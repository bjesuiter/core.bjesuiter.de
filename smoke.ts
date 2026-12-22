import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync, type SQLInputValue, type SQLOutputValue } from "node:sqlite";
import { generateSQLiteDrizzleJson, generateSQLiteMigration } from "drizzle-kit/api";
import { Miniflare, type Request, Response } from "miniflare";
import * as services from "./lib/db/schemas/connected_services.table.ts";
import * as profiles from "./lib/db/schemas/ddns_profiles.table.ts";
import * as loginAttempts from "./lib/db/schemas/login_attempts.table.ts";
import { decryptSecret, encryptSecret } from "./utils/encryption.ts";
import * as sessions from "./lib/db/schemas/sessions.table.ts";
import * as users from "./lib/db/schemas/users.table.ts";

// --- Database: real SQLite with the project schema behind libSQL's HTTP protocol ---
const db = new DatabaseSync(":memory:");
const schema = { ...users, ...sessions, ...services, ...profiles, ...loginAttempts };
for (const statement of await generateSQLiteMigration(
  await generateSQLiteDrizzleJson({}, undefined, "snake_case"),
  await generateSQLiteDrizzleJson(schema, undefined, "snake_case"),
))
  db.exec(statement);
assert.equal(db.prepare("PRAGMA foreign_keys").get()?.foreign_keys, 1);

type Row = Record<string, SQLOutputValue>;
type SqlValue =
  | { type: "null" }
  | { type: "integer" | "text"; value: string }
  | { type: "blob"; base64: string };
type Statement = { sql?: string; sql_id?: number; args?: SqlValue[] };
type Condition =
  | { type: "ok"; step: number }
  | { type: "error"; step: number }
  | { type: "not"; cond: Condition }
  | { type: "and" | "or"; conds: Condition[] };
type Batch = { steps: { condition?: Condition; stmt: Statement }[] };
type PipelineRequest =
  | { type: "close" }
  | { type: "store_sql"; sql_id: number; sql: string }
  | { type: "batch"; batch: Batch }
  | { type: "execute"; stmt: Statement };
type StoredSql = Map<number | undefined, string>;

let failSql: RegExp | null = null;
const decode = (input: SqlValue): SQLInputValue =>
  input.type === "null"
    ? null
    : input.type === "integer"
      ? BigInt(input.value)
      : input.type === "blob"
        ? Buffer.from(input.base64, "base64")
        : input.value;
const encode = (value: SQLOutputValue): SqlValue =>
  value === null
    ? { type: "null" }
    : typeof value === "number" || typeof value === "bigint"
      ? { type: "integer", value: String(value) }
      : value instanceof Uint8Array
        ? { type: "blob", base64: Buffer.from(value).toString("base64") }
        : { type: "text", value };
function execute({ sql, sql_id, args = [] }: Statement, stored: StoredSql) {
  sql ??= stored.get(sql_id);
  assert.ok(sql);
  if (failSql?.test(sql)) throw new Error("simulated database failure");
  const statement = db.prepare(sql);
  const cols = statement.columns().map(({ name }) => ({ name }));
  statement.setReturnArrays(true);
  const rows = (statement.all(...args.map(decode)) as unknown as SQLOutputValue[][]).map((row) =>
    row.map(encode),
  );
  const affected_row_count = db.prepare("SELECT changes() n").get()?.n;
  return { cols, rows, affected_row_count, last_insert_rowid: null };
}
function batch({ steps }: Batch, stored: StoredSql) {
  const step_results: (ReturnType<typeof execute> | null)[] = [];
  const step_errors: ({ message: string; code: string } | null)[] = [];
  const met = (condition?: Condition): boolean => {
    if (!condition) return true;
    if (condition.type === "ok") return step_results[condition.step] != null;
    if (condition.type === "error") return step_errors[condition.step] != null;
    if (condition.type === "not") return !met(condition.cond);
    if (condition.type === "and") return condition.conds.every(met);
    return condition.conds.some(met);
  };
  for (const { condition, stmt } of steps) {
    let result = null;
    let error = null;
    if (met(condition)) {
      try {
        result = execute(stmt, stored);
      } catch (e) {
        error = { message: String(e), code: "SQLITE_ERROR" };
      }
    }
    step_results.push(result);
    step_errors.push(error);
  }
  return { step_results, step_errors };
}
function pipeline({ requests }: { requests: PipelineRequest[] }) {
  const stored: StoredSql = new Map();
  const results = requests.map((request) => {
    try {
      const { type } = request;
      if (request.type === "close") return { type: "ok", response: { type } };
      if (request.type === "store_sql") {
        stored.set(request.sql_id, request.sql);
        return { type: "ok", response: { type } };
      }
      const result =
        request.type === "batch" ? batch(request.batch, stored) : execute(request.stmt, stored);
      return { type: "ok", response: { type, result } };
    } catch (e) {
      return { type: "error", error: { message: String(e), code: "SQLITE_ERROR" } };
    }
  });
  return { baton: null, base_url: null, results };
}
const all = (sql: string, ...args: SQLInputValue[]) => db.prepare(sql).all(...args);
function one(sql: string, ...args: SQLInputValue[]): Row {
  const row = db.prepare(sql).get(...args);
  assert.ok(row, sql);
  return row;
}

// --- Fixtures ---
const uuid = (digit: string) =>
  `${digit.repeat(8)}-${digit.repeat(4)}-4${digit.repeat(3)}-8${digit.repeat(3)}-${digit.repeat(12)}`;
const [alice, bob, root] = [uuid("1"), uuid("2"), uuid("3")];
const [aliceService, bobService, aliceProfile] = [uuid("a"), uuid("b"), uuid("c")];
const now = new Date().toISOString();
const encryptionKey = randomBytes(32).toString("base64");
const passwordHash = createHash("sha256").update("passwordsalt").digest();
for (const [id, name] of [
  [alice, "alice"],
  [bob, "bob"],
  [root, "root"],
])
  db.prepare("INSERT INTO users VALUES (?,?,?,?,?)").run(
    id,
    `${name}@example.test`,
    name,
    passwordHash,
    "salt",
  );
for (const [id, owner, label, key] of [
  [aliceService, alice, "Alice DNS", "alice-key"],
  [bobService, bob, "Bob DNS", "bob-key"],
])
  db.prepare(
    "INSERT INTO connected_services (id,owned_by,created_at,updated_at,service_type,service_label,api_key) VALUES (?,?,?,?,'cloudflare',?,?)",
  ).run(id, owner, now, now, label, key);
const record = (record_name: string) => ({ record_name, zone_id: "zone" });
const dnsRecords = JSON.stringify([record("host.example.test")]);
db.prepare(
  "INSERT INTO ddns_profiles (id,profile_name,dns_records,connected_service_id,ddns_username,ddns_password,last_used_at,created_at,updated_at,owned_by) VALUES (?,'Home',?,?,'user','pass',?,?,?,?)",
).run(aliceProfile, dnsRecords, aliceService, now, now, now, alice);

// --- Cloudflare API ---
type DnsRecord = { name: string; type: string; content: string; [setting: string]: unknown };
let zone: (DnsRecord & { id: string })[] = [];
let cloudflareCalls: { method: string; token: string | null; body?: DnsRecord }[] = [];
async function cloudflare(req: Request, url: URL) {
  const token = req.headers.get("authorization");
  const reply = (result: unknown) =>
    Response.json({ success: true, errors: [], messages: [], result });
  assert.ok(!token?.includes("$"), "never send an encrypted key");
  if (url.pathname.endsWith("/user/tokens/verify")) {
    if (token === "Bearer invalid") return Response.json({ success: false }, { status: 401 });
    return reply({ id: "t", status: token === "Bearer disabled" ? "disabled" : "active" });
  }
  if (req.method === "GET") {
    cloudflareCalls.push({ method: req.method, token });
    // Cloudflare stores names in lowercase and without a trailing dot.
    assert.match(url.searchParams.get("name.exact") ?? "", /^[a-z0-9.-]+[a-z]$/);
    // Ignore the name filter, so the Worker has to check the returned names itself.
    return reply(zone.filter(({ type }) => type === url.searchParams.get("type")));
  }
  const body = (await req.json()) as DnsRecord;
  cloudflareCalls.push({ method: req.method, token, body });
  if (req.method === "PATCH") {
    const existing = zone.find(({ id }) => url.pathname.endsWith(`/${id}`));
    assert.ok(existing);
    return reply(Object.assign(existing, body));
  }
  assert.equal(req.method, "POST");
  zone.push({ id: `new-${zone.length}`, ...body });
  return reply(zone.at(-1));
}

// --- Worker ---
const output = ".cloudflare/output/v1/workers/default";
const bundle = `${output}/bundle`;
const config = JSON.parse(readFileSync(`${output}/worker.config.json`, "utf8"));
assert.equal(config.name, "coresvc");
assert.equal(config.observability.redactQueryString, true);
assert.deepEqual(config.observability.logs, { enabled: true, invocationLogs: false });
assert.equal(config.workersDev, false);
assert.equal(config.previewUrls, false);
assert.equal(config.env.STAGE.value, "workers");
for (const name of [
  "CORE_DATABASE_URL",
  "TURSO_AUTH_TOKEN",
  "CORE_ENCRYPTION_KEY",
  "CORE_ROOT_USER_EMAIL",
])
  assert.deepEqual(config.env[name], { type: "secret" });
assert.ok(!config.env.CORE_ROOT_USER_PASSWORD);

const text = (value: string) => ({ type: "text" as const, value });
const { mainModule } = config.manifest;
const modules = Object.fromEntries(
  readdirSync(bundle, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".js"))
    .map((file) => [
      file,
      { type: "esm" as const, contents: readFileSync(`${bundle}/${file}`, "utf8") },
    ]),
);
const mf = new Miniflare({
  workers: [
    {
      config: {
        ...config,
        manifest: { mainModule, modules },
        env: {
          ...config.env,
          // Mixed case on purpose: root protection must not depend on spelling.
          CORE_ROOT_USER_EMAIL: text("Root@Example.test"),
          CORE_DATABASE_URL: text("libsql://db.example.test"),
          TURSO_AUTH_TOKEN: text("fixture"),
          CORE_ENCRYPTION_KEY: text(encryptionKey),
        },
      },
      dev: {
        outboundService: {
          type: "fetcher",
          handler: async (req) => {
            const url = new URL(req.url);
            if (url.hostname === "api.cloudflare.com") return cloudflare(req, url);
            assert.equal(url.hostname, "db.example.test");
            return Response.json(pipeline((await req.json()) as { requests: PipelineRequest[] }));
          },
        },
      },
    },
  ],
});

const origin = "https://core.example.test";
type Headers = Record<string, string>;
type FormCase = [form: Record<string, string>, message: RegExp];
type Options = {
  status?: number;
  form?: Record<string, string>;
  method?: string;
  headers?: Headers;
  body?: string | Buffer;
};
async function request(path: string, { status = 200, form, method, headers, body }: Options = {}) {
  const res = await mf.dispatchFetch(origin + path, {
    redirect: "manual",
    method: method ?? (form || body ? "POST" : "GET"),
    headers: { ...(form || body ? { origin } : {}), ...headers },
    body: form ? new URLSearchParams(form) : body,
  });
  const text = await res.text();
  assert.equal(res.status, status, `${method ?? ""} ${path}: ${text.slice(0, 200)}`);
  if (headers?.cookie && status === 200)
    assert.match(res.headers.get("cache-control") ?? "", /no-store/, path);
  return { text, headers: res.headers };
}
const redirected = async (path: string, to: string, options?: Options) => {
  const res = await request(path, { status: 303, ...options });
  assert.equal(res.headers.get("location"), to, path);
  return res;
};
async function login(name: string, password = "password") {
  const form = { email: `${name}@example.test`, password };
  const cookie = (await redirected("/login", "/home", { form })).headers.get("set-cookie");
  assert.ok(cookie);
  assert.match(cookie, /session_token=/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  return { cookie: cookie.split(";")[0] };
}

// Server functions, called the way the client bundle calls them.
const clientAssets = `${output}/assets/assets`;
const serverFns = readdirSync(clientAssets)
  .filter((file) => file.endsWith(".js"))
  .flatMap((file) =>
    [
      ...readFileSync(`${clientAssets}/${file}`, "utf8").matchAll(
        /method:[`"'](GET|POST)[`"']\}\)[\s\S]{0,200}?([a-f0-9]{64})/g,
      ),
    ].map(([, method, id]) => ({ file, method, id })),
  );
type ServerFn = (typeof serverFns)[number];
async function rpc({ id, method }: ServerFn, { form, headers, status }: Options = {}) {
  let body;
  const contentType: Headers = {};
  if (form) {
    const data = new FormData();
    for (const [name, value] of Object.entries(form)) data.set(name, value);
    const encoded = new globalThis.Response(data);
    contentType["content-type"] = encoded.headers.get("content-type") ?? "";
    body = Buffer.from(await encoded.arrayBuffer());
  }
  return request(`/_serverFn/${id}`, {
    status,
    method,
    body,
    headers: { origin, "x-tsr-serverFn": "true", ...contentType, ...headers },
  });
}
function saveFn(route: string): ServerFn {
  const fn = serverFns.find(
    ({ file, method }) => method === "POST" && file.startsWith(`${route}-`),
  );
  assert.ok(fn, route);
  return fn;
}

type Logins = Record<"asAlice" | "asBob" | "asRoot", { cookie: string }>;
const tests: Record<string, (logins: Logins) => Promise<void>> = {
  async "anonymous requests"() {
    const page = (await request("/login")).text;
    assert.match(page, /Login to continue/);
    assert.ok(page.includes('href="/favicon.svg"'));
    await request("/utils/register-root", { status: 404 });
    await request("/utils/register-root", { status: 404, body: "test" });
    await request("/login", { status: 400, form: { email: "bad" } });
    await request("/login", {
      status: 401,
      form: { email: "alice@example.test", password: "bad" },
    });
    await redirected("/", "/login");
    for (const path of ["/home", "/users/add", "/ddns-profiles/add", "/account/password"])
      await redirected(path, "/login");
    for (const path of [
      "/users/add",
      "/users/bob%40example.test/edit",
      "/users/bob%40example.test/delete",
      `/connected-services/${aliceService}/delete`,
      `/ddns-profiles/${aliceProfile}/duplicate`,
      "/account/password",
      "/logout",
    ])
      await redirected(path, "/login", { body: "test" });

    assert.ok(serverFns.length >= 20);
    for (const fn of serverFns) assert.match((await rpc(fn)).text, /\/login/, fn.file);
  },

  async "admin pages"({ asAlice }) {
    for (const [path, expected] of [
      ["/home", "Welcome, "],
      ["/users", "Platform Users"],
      ["/users/alice%40example.test/edit", "Display Name"],
      ["/connected-services", "Alice DNS"],
      ["/connected-services/add", "Service Label"],
      [`/connected-services/${aliceService}/edit`, "Leave empty"],
      [`/connected-services/${aliceService}/revalidate`, "is valid"],
      ["/sessions", "Your current session"],
      ["/ddns-profiles", "Home"],
      ["/ddns-profiles/add", "Alice DNS"],
      [`/ddns-profiles/${aliceProfile}/edit`, "Alice DNS"],
      [`/ddns-profiles/${aliceProfile}/duplicate`, "Home Copy"],
      ["/permissions", "Permissions"],
      ["/account/password", "Repeat New Password"],
    ]) {
      const { text } = await request(path, { headers: asAlice });
      assert.ok(text.includes(expected), path);
      assert.ok(text.includes("Manage Users"), path);
      assert.ok(!text.includes("alice-key") && !text.includes("Bob DNS"), path);
      assert.ok(!text.includes(passwordHash.toString("base64")), path);
    }
    assert.ok(!(await request("/home", { headers: asAlice })).text.includes("unknown"));
    for (const path of ["/users/x/delete", "/sessions/x/delete", "/ddns-profiles/x/delete"])
      await request(path, { status: 405, headers: asAlice });
  },

  async "cross-site requests"({ asRoot }) {
    const form = {
      email: "csrf@example.test",
      label: "x",
      init_password_option: "generate_password",
    };
    const foreign: Headers[] = [
      { origin: "https://evil.example.test" },
      { "sec-fetch-site": "same-site" },
    ];
    for (const headers of foreign) {
      await request("/users/add", { status: 403, form, headers: { ...asRoot, ...headers } });
      await rpc(saveFn("_admin.users.add"), {
        status: 403,
        form,
        headers: { ...asRoot, ...headers },
      });
    }
    assert.equal(all("SELECT id FROM users WHERE email = 'csrf@example.test'").length, 0);
  },

  async "user management"({ asAlice, asBob, asRoot }) {
    const add = (email: string) => ({
      label: "New",
      email,
      init_password_option: "custom_password",
      password: "password",
    });
    await request("/users/add", { status: 403, headers: asAlice });
    await request("/users/add", {
      status: 403,
      headers: asAlice,
      form: add("new@example.test"),
    });
    await request("/users/bob%40example.test/delete", {
      status: 403,
      headers: asAlice,
      body: "test",
    });
    const denied = await rpc(saveFn("_admin.users.add"), {
      headers: asAlice,
      form: add("new@example.test"),
    });
    assert.match(denied.text, /Forbidden/);

    await request("/users/add", { headers: asRoot, form: add("New@example.test") });
    await request("/users/add", { status: 400, headers: asRoot, form: add("NEW@example.test") });
    await request("/users/add", { status: 400, headers: asRoot, form: add("root@example.test") });
    assert.equal(all("SELECT id FROM users WHERE email = 'new@example.test'").length, 1);
    await login("new");
    const remove = async (email: string) =>
      (
        await request(`/users/${encodeURIComponent(email)}/delete`, {
          headers: asRoot,
          body: "test",
        })
      ).text;
    assert.match(await remove("root@example.test"), /user is protected/);
    assert.match(await remove("bob@example.test"), /still owns/);
    assert.match(await remove("new@example.test"), /User deleted/);
    assert.equal(all("SELECT id FROM users WHERE email = 'new@example.test'").length, 0);
    assert.equal(
      all("SELECT id FROM sessions WHERE user_id NOT IN (SELECT id FROM users)").length,
      0,
    );

    const edit = "/users/bob%40example.test/edit";
    const changes = (email: string, label = "Changed", id = bob) => ({ email, label, id });
    await request(edit, { status: 403, headers: asAlice, form: changes("bob@example.test") });
    await request(edit, {
      status: 409,
      headers: asBob,
      form: changes("bob@example.test", "Bad", alice),
    });
    const rejected: FormCase[] = [
      [changes("invalid"), /valid email/],
      [changes("bob@example.test", "   "), /display name/],
      [changes("ALICE@example.test"), /already in use/],
      [changes("root@example.test"), /reserved/],
    ];
    for (const [form, message] of rejected)
      assert.match((await request(edit, { headers: asBob, form })).text, message);
    await redirected(edit, "/users", {
      headers: asBob,
      form: changes("Robert@Example.test", "  New name  "),
    });
    assert.deepEqual(
      { ...one("SELECT email, label FROM users WHERE id = ?", bob) },
      {
        email: "robert@example.test",
        label: "New name",
      },
    );
    await redirected("/users/robert%40example.test/edit", "/users", {
      headers: asRoot,
      form: changes("bob@example.test", "bob"),
    });
    assert.match(
      (
        await request("/users/root%40example.test/edit", {
          headers: asRoot,
          form: changes("other@example.test", "Root", root),
        })
      ).text,
      /root email cannot/,
    );
  },

  async "password hashes"({ asRoot }) {
    const salt = (email: string) =>
      String(one("SELECT password_salt FROM users WHERE email = ?", email).password_salt);
    const old = db.prepare(
      "UPDATE users SET password_hash = ?, password_salt = 'salt' WHERE id = ?",
    );
    old.run(passwordHash, alice);
    const wrong = { email: "alice@example.test", password: "wrong" };
    await request("/login", { status: 401, form: wrong });
    assert.equal(salt("alice@example.test"), "salt");
    await login("alice");
    const upgraded = salt("alice@example.test");
    assert.match(upgraded, /^pbkdf2-sha256-600000\$/);
    await login("alice");
    await request("/login", { status: 401, form: wrong });
    assert.equal(salt("alice@example.test"), upgraded);

    // Two logins at once upgrade the same hash. Both must succeed.
    old.run(passwordHash, alice);
    await Promise.all([login("alice"), login("alice")]);

    // The password changes after it was checked and before the session exists.
    old.run(passwordHash, alice);
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(alice);
    db.exec(`CREATE TRIGGER race AFTER DELETE ON login_attempts BEGIN
      UPDATE users SET password_salt = 'raced' WHERE id = '${alice}'; END`);
    await request("/login", {
      status: 401,
      form: { email: "alice@example.test", password: "password" },
    });
    db.exec("DROP TRIGGER race");
    assert.equal(all("SELECT id FROM sessions WHERE user_id = ?", alice).length, 0);

    // A failed upgrade must not block the login.
    old.run(passwordHash, alice);
    failSql = /update "users"/;
    await login("alice");
    failSql = null;

    const form = {
      label: "New",
      email: "hash@example.test",
      init_password_option: "custom_password",
      password: "password",
    };
    await request("/users/add", { headers: asRoot, form });
    assert.match(salt("hash@example.test"), /^pbkdf2-sha256-600000\$/);
    await request("/users/hash%40example.test/delete", { headers: asRoot, body: "test" });
  },

  async "login limit"() {
    const attempt = (address: string, password: string, status: number) =>
      request("/login", {
        status,
        form: { email: "alice@example.test", password },
        headers: { "cf-connecting-ip": address },
      });
    const [home, neighbour] = ["2001:db8:0:7::1", "2001:0db8::7:a:b:c:d"];
    const row = () => one("SELECT * FROM login_attempts WHERE client = '2001:db8:0:7::/64'");
    const expire = (ago = 0) =>
      db.prepare("UPDATE login_attempts SET blocked_until = ?").run(Date.now() - ago);

    for (let i = 0; i < 5; i++) await attempt(home, "wrong", 401);
    const blocked = await attempt(neighbour, "password", 429);
    const seconds = Number(blocked.headers.get("retry-after"));
    assert.ok(seconds > 20 && seconds <= 30, String(seconds));
    assert.match(blocked.text, /Try again in/);
    assert.equal(row().failures, 5);
    await attempt("192.0.2.1", "password", 303);

    const delays = [];
    for (let i = 0; i < 9; i++) {
      expire();
      const start = Date.now();
      await attempt(home, "wrong", 401);
      delays.push(Math.round((Number(row().blocked_until) - start) / 60_000));
    }
    assert.deepEqual(delays, [1, 2, 4, 8, 16, 32, 60, 60, 60]);

    expire();
    await attempt(home, "password", 303);
    await attempt(home, "wrong", 401);
    assert.equal(row().failures, 1);
    db.exec("UPDATE login_attempts SET failures = 50");
    expire(25 * 60 * 60 * 1000);
    await attempt(home, "wrong", 401);
    assert.equal(row().failures, 1);

    const parallel = await Promise.all(
      Array.from({ length: 12 }, async () => {
        const res = await mf.dispatchFetch(`${origin}/login`, {
          method: "POST",
          headers: { origin, "cf-connecting-ip": "192.0.2.9" },
          body: new URLSearchParams({ email: "alice@example.test", password: "wrong" }),
        });
        await res.text();
        return res.status;
      }),
    );
    assert.equal(parallel.filter((status) => status === 401).length, 5);
    assert.equal(parallel.filter((status) => status === 429).length, 7);
    db.exec("DELETE FROM login_attempts");
  },

  async "password change"({ asAlice, asBob }) {
    const path = "/account/password";
    const save = saveFn("_admin.account.password");
    const user = (id: string) => ({ ...one("SELECT * FROM users WHERE id = ?", id) });
    const change = (current: string, next: string, repeat = next) => ({
      current_password: current,
      new_password: next,
      repeat_password: repeat,
      id: bob,
      email: "bob@example.test",
      user_id: bob,
      _target: bob,
    });
    const secretFree = (text: string) => {
      const { password_hash, password_salt } = user(alice);
      const hash = Buffer.from(password_hash as Uint8Array);
      for (const secret of [hash.toString("base64"), hash.toString("hex"), hash.join(",")])
        assert.ok(!text.includes(secret));
      assert.ok(!text.includes(String(password_salt)));
      assert.doesNotMatch(text, /-secret|pbkdf2/);
      return text;
    };
    const native = async (form: Record<string, string>, options: Options = {}) =>
      secretFree((await request(path, { headers: asAlice, form, ...options })).text);
    const viaRpc = async (form: Record<string, string>, headers: Headers = asAlice) =>
      secretFree((await rpc(save, { headers, form })).text);
    const [aliceBefore, bobBefore] = [user(alice), user(bob)];
    const page = secretFree((await request(path, { headers: asAlice })).text);
    for (const [name, autocomplete] of [
      ["current_password", "current-password"],
      ["new_password", "new-password"],
      ["repeat_password", "new-password"],
    ]) {
      assert.ok(page.includes(`for="${name}"`), name);
      const input = page.match(new RegExp(`<input[^>]*id="${name}"[^>]*>`))?.[0] ?? "";
      assert.match(input, new RegExp(`autocomplete="${autocomplete}"`, "i"));
      assert.ok(input.includes(`name="${name}"`), name);
    }

    const other = await login("alice");
    const rejected: FormCase[] = [
      [change("", "first-secret"), /Enter your current password/],
      [change("password", "secret7"), /at least 8 characters/],
      [change("password", "first-secret", "other-secret"), /do not match/],
      [change("same-secret", "same-secret"), /must differ/],
    ];
    for (const [form, message] of rejected) {
      assert.match(await native(form), message);
      assert.match(await viaRpc(form), message);
    }
    assert.equal(all("SELECT * FROM login_attempts").length, 0);
    const wrong = change("wrong-secret", "first-secret");
    assert.match(await native(wrong), /current password is incorrect/);
    assert.match(await viaRpc(wrong), /current password is incorrect/);
    assert.equal(one("SELECT failures FROM login_attempts").failures, 2);

    // Clearing the failures happens between reading the old salt and writing the new one.
    db.exec(`CREATE TRIGGER race AFTER DELETE ON login_attempts BEGIN
      UPDATE users SET password_salt = 'raced' WHERE id = '${alice}'; END`);
    assert.match(await native(change("password", "first-secret")), /changed in the meantime/);
    db.exec("DROP TRIGGER race");
    assert.deepEqual(user(alice), { ...aliceBefore, password_salt: "raced" });
    db.prepare("UPDATE users SET password_salt = ? WHERE id = ?").run(
      aliceBefore.password_salt,
      alice,
    );
    failSql = /delete from "sessions"/;
    await native(change("password", "first-secret"), { status: 500 });
    failSql = null;
    assert.deepEqual(user(alice), aliceBefore);
    await request("/home", { headers: other });

    const success = /password was changed.*other devices were signed out/;
    assert.match(await native(change("password", "first-secret")), success);
    await request("/home", { headers: asAlice });
    await redirected("/home", "/login", { headers: other });
    await request("/home", { headers: asBob });
    await request("/login", {
      status: 401,
      form: { email: "alice@example.test", password: "password" },
    });
    const second = await login("alice", "first-secret");

    assert.match(await viaRpc(change("first-secret", "password")), /changed/);
    await request("/home", { headers: asAlice });
    await redirected("/home", "/login", { headers: second });
    await login("alice");
    assert.deepEqual(user(bob), bobBefore);

    const from = (address: string) => ({ ...asAlice, "cf-connecting-ip": address });
    const headers = from("192.0.2.20");
    for (let i = 0; i < 4; i++) assert.match(await viaRpc(wrong, headers), /is incorrect/);
    assert.match(await native(wrong, { headers }), /is incorrect/);
    const valid = change("password", "first-secret");
    assert.match(await native(valid, { headers, status: 429 }), /Try again in \d+ seconds/);
    assert.match(await viaRpc(valid, headers), /Try again in \d+ seconds/);
    await request("/login", {
      status: 429,
      headers: { "cf-connecting-ip": "192.0.2.20" },
      form: { email: "alice@example.test", password: "password" },
    });
    assert.match(await viaRpc(wrong, from("192.0.2.21")), /is incorrect/);
    db.exec("DELETE FROM login_attempts");
  },

  async "session management"({ asAlice, asRoot }) {
    const bobSession = await login("bob");
    const id = bobSession.cookie.split("=")[1].split(".")[0];
    assert.ok(!(await request("/sessions", { headers: asAlice })).text.includes(id));
    assert.ok((await request("/sessions", { headers: asRoot })).text.includes(id));
    const remove = (headers: Headers) =>
      request(`/sessions/${id}/delete`, { headers, body: "test" });
    assert.match((await remove(asAlice)).text, /not found/);
    await request("/home", { headers: bobSession });
    assert.match((await remove(asRoot)).text, /successfully deleted/);
    await redirected("/home", "/login", { headers: bobSession });

    const tampered = { cookie: `${asAlice.cookie.slice(0, -3)}zzz` };
    await redirected("/home", "/login", { headers: tampered });
    const expired = await login("bob");
    db.prepare("UPDATE sessions SET created_at = ? WHERE user_id = ?").run(
      new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      bob,
    );
    await login("alice");
    assert.equal(all("SELECT id FROM sessions WHERE user_id = ?", bob).length, 0);
    await redirected("/home", "/login", { headers: expired });

    const leaving = await login("bob");
    const { headers } = await redirected("/logout", "/login", { headers: leaving, body: "test" });
    assert.match(headers.get("set-cookie") ?? "", /session_token=;.*Max-Age=0/);
    await redirected("/home", "/login", { headers: leaving });
  },

  async pagination({ asBob }) {
    const add = (count: number) => {
      for (let i = 0; i < count; i++)
        db.prepare(
          "INSERT INTO connected_services SELECT ?, owned_by, created_at, updated_at, service_type, 'Filler', api_key FROM connected_services WHERE id = ?",
        ).run(crypto.randomUUID(), bobService);
    };
    // React separates adjacent text with comments.
    const page = async (query = "") =>
      (await request(`/connected-services${query}`, { headers: asBob })).text.replaceAll(
        "<!-- -->",
        "",
      );
    add(99);
    assert.doesNotMatch(await page(), /Next Page/);
    add(1);
    assert.match(await page(), /Page 1 of 2/);
    const last = await page("?page=1");
    assert.match(last, /Page 2 of 2/);
    assert.match(last, /<a[^>]*aria-disabled="true"[^>]*>Next Page/);
    db.exec("DELETE FROM connected_services WHERE service_label = 'Filler'");
  },

  async "connected services"({ asAlice, asBob }) {
    const add = (api_key: string) => ({
      service_type: "cloudflare",
      service_label: "Added",
      api_key,
    });
    for (const key of ["invalid", "disabled", ""])
      await request("/connected-services/add", { status: 400, headers: asAlice, form: add(key) });
    const added = await rpc(saveFn("_admin.connected-services.add"), {
      headers: asAlice,
      form: add("valid-key"),
    });
    assert.match(added.text, /created/);
    const { id } = one("SELECT id FROM connected_services WHERE service_label = 'Added'");
    const storedKey = () =>
      String(one("SELECT api_key FROM connected_services WHERE id = ?", id).api_key);
    const encrypted = storedKey();
    assert.match(encrypted, /^aes-256-gcm\$/);
    assert.equal(await decryptSecret(encrypted, String(id), encryptionKey), "valid-key");
    await assert.rejects(decryptSecret(encrypted, aliceService, encryptionKey));
    assert.match(
      (await request(`/connected-services/${id}/revalidate`, { headers: asAlice })).text,
      /is valid/,
    );

    for (const action of ["edit", "revalidate"])
      assert.match(
        (await request(`/connected-services/${id}/${action}`, { headers: asBob })).text,
        /not found/,
      );
    await request(`/connected-services/${id}/edit`, {
      headers: asAlice,
      form: { service_label: "Renamed", api_key: "" },
    });
    assert.equal(
      one("SELECT service_label FROM connected_services WHERE id = ?", id).service_label,
      "Renamed",
    );
    assert.equal(storedKey(), encrypted);
    await request(`/connected-services/${id}/edit`, {
      headers: asAlice,
      form: { service_label: "Renamed", api_key: "new-key" },
    });
    assert.equal(await decryptSecret(storedKey(), String(id), encryptionKey), "new-key");
    const remove = async (service: SQLOutputValue, headers: Headers) =>
      (await request(`/connected-services/${service}/delete`, { headers, body: "test" })).text;
    assert.match(await remove(id, asBob), /not found/);
    assert.match(await remove(aliceService, asAlice), /used by/);
    assert.match(await remove(id, asAlice), /successfully deleted/);
    assert.equal(all("SELECT id FROM connected_services").length, 2);
  },

  async "DDNS profiles"({ asAlice, asBob }) {
    const valid = {
      profile_name: "Added",
      connected_service_id: aliceService,
      dns_records: dnsRecords,
      allowed_user_agent: "",
      ipv4_enabled: "on",
    };
    const { ipv4_enabled: _, ...noVersion } = valid;
    const rejected: FormCase[] = [
      [{ ...valid, connected_service_id: bobService }, /Connected service not found/],
      [{ ...valid, dns_records: "[{bad" }, /valid JSON/],
      [
        { ...valid, dns_records: JSON.stringify([record("host.example.test/path")]) },
        /Enter a DNS name/,
      ],
      [{ ...valid, dns_records: "[]" }, /at least one DNS record/],
      [noVersion, /Enable IPv4 or IPv6/],
    ];
    for (const [form, message] of rejected)
      for (const action of ["add", `${aliceProfile}/edit`, `${aliceProfile}/duplicate`]) {
        const { text } = await request(`/ddns-profiles/${action}`, { headers: asAlice, form });
        assert.match(text, message, action);
        assert.ok(text.includes('value="Added"'), "keeps the submitted values");
      }
    assert.equal(all("SELECT id FROM ddns_profiles").length, 1);

    const created = (await request("/ddns-profiles/add", { headers: asAlice, form: valid })).text;
    const { id, ddns_username, ddns_password } = one(
      "SELECT * FROM ddns_profiles WHERE profile_name = 'Added'",
    );
    const password = created.match(/Password:<\/strong>[^a-z]*([a-z2-9]{24})/)?.[1];
    assert.match(String(ddns_password), /^sha256\$/);
    assert.ok(!created.includes(String(ddns_password)));
    for (const [secret, status] of [
      [password, 200],
      [ddns_password, 401],
      ["", 401],
    ] as const)
      await request(`/ddns/${id}?ip=192.0.2.1`, {
        status,
        headers: { authorization: `Basic ${btoa(`${ddns_username}:${secret}`)}` },
      });
    zone = [];

    // Submit exactly what the rendered form offers.
    const page = (await request(`/ddns-profiles/${id}/duplicate`, { headers: asAlice })).text;
    assert.match(page, /<input[^>]*name="ipv4_enabled"[^>]*checked=""/);
    const duplicate = { ...valid, profile_name: "Added Copy" };
    await request(`/ddns-profiles/${id}/duplicate`, { headers: asAlice, form: duplicate });
    const copy = one("SELECT * FROM ddns_profiles WHERE profile_name = 'Added Copy'");
    assert.equal(copy.ipv4_enabled, 1);
    const conflict = await request(`/ddns-profiles/${id}/duplicate`, {
      headers: asAlice,
      form: duplicate,
    });
    assert.match(conflict.text, /already exists/);

    await request(`/ddns-profiles/${aliceProfile}/edit`, {
      headers: asAlice,
      form: { ...valid, profile_name: "Home" },
    });
    assert.equal(
      one("SELECT last_used_at FROM ddns_profiles WHERE id = ?", aliceProfile).last_used_at,
      now,
    );

    for (const action of ["edit", "duplicate"])
      assert.match(
        (await request(`/ddns-profiles/${id}/${action}`, { headers: asBob })).text,
        /not found/,
      );
    const remove = async (profile: SQLOutputValue, headers: Headers) =>
      (await request(`/ddns-profiles/${profile}/delete`, { headers, body: "test" })).text;
    assert.match(await remove(id, asBob), /not found/);
    for (const profile of [id, copy.id])
      assert.match(await remove(profile, asAlice), /successfully deleted/);
  },

  async "DDNS endpoint"() {
    const authorization = `Basic ${btoa("user:pass")}`;
    const set = (columns: Record<string, SQLInputValue>) => {
      for (const [name, value] of Object.entries(columns))
        db.prepare(`UPDATE ddns_profiles SET ${name} = ? WHERE id = ?`).run(value, aliceProfile);
    };
    const ddns = async (query: string, status = 200, options: Options = {}) => {
      cloudflareCalls = [];
      const { headers = { authorization }, ...rest } = options;
      const res = await request(`/ddns/${aliceProfile}${query}`, { status, headers, ...rest });
      return { ...res, writes: cloudflareCalls.filter(({ method }) => method !== "GET") };
    };

    await request("/ddns/missing", { status: 404 });
    const challenge = await ddns("?ip=192.0.2.1", 401, { headers: {} });
    assert.match(challenge.headers.get("www-authenticate") ?? "", /^Basic/);
    await ddns("?ip=192.0.2.1", 401, { headers: { authorization: `Basic ${btoa("user:no")}` } });
    set({ allowed_user_agent: "client" });
    await ddns("?ip=192.0.2.1", 403);
    set({ allowed_user_agent: null });
    for (const query of ["", "?ip=", "?ip=banana", "?ipv4=2001:db8::1"]) await ddns(query, 400);
    for (const method of ["HEAD", "DELETE", "OPTIONS", "PUT"])
      await ddns("?ip=192.0.2.1", 405, { method });
    set({ ipv4_enabled: 0 });
    await ddns("?ip=192.0.2.1", 409);
    set({ ipv4_enabled: 1, dns_records: "[]" });
    await ddns("?ip=192.0.2.1", 409);
    assert.equal(zone.length, 0);

    // Create, then no write when unchanged. Lowercase scheme and POST without Origin are valid.
    set({ dns_records: dnsRecords, last_used_at: null });
    assert.equal((await ddns("?ip=192.0.2.1", 200, { method: "POST" })).writes.length, 1);
    assert.deepEqual(zone, [
      { id: "new-0", name: "host.example.test", type: "A", content: "192.0.2.1", ttl: 120 },
    ]);
    assert.ok(
      one("SELECT last_used_at FROM ddns_profiles WHERE id = ?", aliceProfile).last_used_at,
    );
    const lowercase = { headers: { authorization: authorization.replace("Basic", "basic") } };
    assert.equal((await ddns("?ipv4=192.0.2.1", 200, lowercase)).writes.length, 0);

    // Another host comes first. It must stay untouched, and so must unrelated settings.
    const other = { id: "other", name: "www.example.test", type: "A", content: "198.51.100.1" };
    const own = { id: "own", name: "host.example.test", type: "A", content: "198.51.100.2" };
    zone = [{ ...other }, { ...own, proxied: true, ttl: 1, comment: "keep" }];
    const { writes } = await ddns("?ip=192.0.2.1");
    assert.deepEqual(
      writes.map(({ method, body }) => [method, body]),
      [["PATCH", { name: "host.example.test", type: "A", content: "192.0.2.1" }]],
    );
    assert.deepEqual(zone, [
      other,
      { ...own, content: "192.0.2.1", proxied: true, ttl: 1, comment: "keep" },
    ]);

    // Several records, both IP versions, any spelling of names and addresses.
    set({
      ipv6_enabled: 1,
      dns_records: JSON.stringify([record("Host.Example.test."), record("second.example.test")]),
    });
    await ddns("?ip=192.0.2.1", 400);
    await ddns("?ip=192.0.2.1&ipv6=192.0.2.1", 400);
    zone.push({ id: "v6", name: "host.example.test", type: "AAAA", content: "2001:db8::1" });
    const both = await ddns("?ip=192.0.2.1&ipv6=2001:0DB8:0::1");
    assert.deepEqual(
      both.writes.map(({ method, body }) => `${method} ${body?.type} ${body?.content}`).sort(),
      ["POST A 192.0.2.1", "POST AAAA 2001:db8::1"],
    );
    set({ ipv6_enabled: 0, dns_records: dnsRecords });

    // Stored before names were validated: must not update the host in front of the path.
    set({ dns_records: JSON.stringify([record("host.example.test/path")]) });
    await ddns("?ip=192.0.2.9", 500);
    assert.equal(cloudflareCalls.length, 0);
    set({ dns_records: dnsRecords });

    // A failed timestamp does not undo a finished DNS update.
    failSql = /update "ddns_profiles"/;
    await ddns("?ip=192.0.2.3");
    failSql = null;

    // Works with keys stored before and after encryption was introduced.
    const setKey = db.prepare("UPDATE connected_services SET api_key = ? WHERE id = ?");
    setKey.run(await encryptSecret("alice-key", aliceService, encryptionKey), aliceService);
    await ddns("?ip=192.0.2.5");
    assert.ok(cloudflareCalls.length);
    assert.ok(cloudflareCalls.every(({ token }) => token === "Bearer alice-key"));
    setKey.run("alice-key", aliceService);

    // A profile stored with somebody else's service must not use that token.
    set({ connected_service_id: bobService });
    await ddns("?ip=192.0.2.4", 500);
    assert.equal(cloudflareCalls.length, 0);
    set({ connected_service_id: aliceService });
  },

  async "database failures"({ asAlice }) {
    const leaked = /Failed query|insert into|simulated|valid-key/i;
    failSql = /from "sessions" inner join/;
    await request("/home", { status: 500, headers: asAlice });
    failSql = /from "users" where/;
    await request("/login", {
      status: 500,
      form: { email: "alice@example.test", password: "password" },
    });
    for (const [table, path] of [
      ["ddns_profiles", "/ddns-profiles"],
      ["sessions", "/sessions"],
    ]) {
      failSql = new RegExp(`from "${table}" left join`);
      assert.doesNotMatch((await request(path, { status: 500, headers: asAlice })).text, leaked);
    }
    failSql = /insert into "connected_services"/;
    const form = { service_type: "cloudflare", service_label: "x", api_key: "valid-key" };
    const page = await request("/connected-services/add", { status: 500, headers: asAlice, form });
    assert.doesNotMatch(page.text, leaked);
    const call = await rpc(saveFn("_admin.connected-services.add"), { headers: asAlice, form });
    assert.match(call.text, /Internal Server Error/);
    assert.doesNotMatch(call.text, leaked);
    failSql = null;
  },
};

try {
  for (const [name, test] of Object.entries(tests)) {
    // Each test signs in again, because some of them end sessions.
    await test({
      asAlice: await login("alice"),
      asBob: await login("bob"),
      asRoot: await login("root"),
    });
    console.log(`✓ ${name}`);
  }
} finally {
  await mf.dispose();
  db.close();
}
