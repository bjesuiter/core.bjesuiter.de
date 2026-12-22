import { DatabaseSync } from "node:sqlite";
import { Miniflare, Response } from "miniflare";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
let session,
  cookie,
  updated = false,
  aaaa = false,
  dns = false;
const text = (value) => ({ type: "text", value });
const user = [
  text("u"),
  text("user@example.test"),
  text("Example"),
  {
    type: "blob",
    base64: createHash("sha256").update("passwordsalt").digest("base64"),
  },
  text("salt"),
];
const profiles = new DatabaseSync(":memory:");
profiles.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT NOT NULL,label TEXT NOT NULL);
INSERT INTO users VALUES ('u','user@example.test','Example'),('r','root@example.test','Root'),('other','taken@example.test','Taken');`);
const root = ".cloudflare/output/v1/workers/default/bundle";
const config = JSON.parse(readFileSync(root + "/../worker.config.json", "utf8"));
assert.equal(config.name, "coresvc");
assert.equal(config.observability.redactQueryString, true);
assert.equal(config.observability.logs.enabled, true);
assert.equal(config.observability.logs.invocationLogs, false);
assert.equal(config.workersDev, false);
assert.equal(config.previewUrls, false);
assert.equal(config.env.STAGE.value, "workers");
for (const name of [
  "CORE_DATABASE_URL",
  "TURSO_AUTH_TOKEN",
  "CORE_ROOT_USER_EMAIL",
  "CORE_ROOT_USER_LABEL",
  "CORE_ROOT_USER_PASSWORD",
]) {
  assert.deepEqual(config.env[name], { type: "secret" });
}
const mf = new Miniflare({
  workers: [
    {
      name: "coresvc",
      modulesRoot: root,
      modules: [
        "index.js",
        ...readdirSync(root + "/assets")
          .filter((x) => x.endsWith(".js"))
          .map((x) => "assets/" + x),
      ].map((x) => ({ type: "ESModule", path: root + "/" + x })),
      compatibilityDate: config.compatibilityDate,
      compatibilityFlags: config.compatibilityFlags,
      bindings: {
        STAGE: config.env.STAGE.value,
        CORE_ROOT_USER_LABEL: "fixture",
        CORE_ROOT_USER_EMAIL: "root@example.test",
        CORE_ROOT_USER_PASSWORD: "fixture",
        CORE_DATABASE_URL: "libsql://db.example.test",
        TURSO_AUTH_TOKEN: "fixture",
      },
      outboundService: async (req) => {
        const url = new URL(req.url);
        if (url.hostname === "api.cloudflare.com") {
          assert.equal(req.headers.get("authorization"), "Bearer mock");
          if (req.method === "GET")
            return Response.json({
              success: true,
              result:
                url.searchParams.get("type") === "AAAA"
                  ? [{ id: "existing", content: "2001:db8::2" }]
                  : [],
            });
          if (req.method === "PUT") {
            assert.ok(url.pathname.endsWith("/existing"));
            const record = await req.json();
            assert.equal(record.type, "AAAA");
            assert.equal(record.content, "2001:db8::1");
            aaaa = true;
            return Response.json({ success: true, result: { id: "existing" } });
          }
          assert.equal(req.method, "POST");
          assert.equal((await req.json()).content, "192.0.2.1");
          dns = true;
          return Response.json({ success: true, result: { id: "record" } });
        }
        assert.equal(url.hostname, "db.example.test");
        const { sql, args } = (await req.json()).requests[0].stmt;
        let rows = [];
        if (sql.includes('from "users"') && sql.includes("password_hash")) rows = [user];
        else if (sql.includes('from "users"') || sql.startsWith('update "users"')) {
          const stmt = profiles.prepare(sql);
          stmt.setReturnArrays(true);
          rows = stmt.all(...args.map((a) => a.value)).map((row) => row.map(text));
        } else if (sql.includes('from "connected_services"')) {
          const service = [
            "service",
            "u",
            "2026-01-02T03:04:05.000Z",
            "2026-01-02T03:04:05.000Z",
            "cloudflare",
            "Example DNS",
            "private-key-fixture",
          ].map(text);
          rows = [
            sql.includes("api_key") ? service : [service[0], service[4], service[5], service[2]],
          ];
        } else if (sql.includes('from "sessions" left join') && session)
          rows = [[user[0], user[1], session[3], session[0]]];
        else if (sql.startsWith('insert into "sessions"')) session = args;
        else if (sql.startsWith('delete from "sessions"')) session = undefined;
        else if (session && sql.includes('from "sessions"')) rows = [[...session, ...user]];
        else if (
          sql.includes('from "ddns_profiles"') &&
          ["fixture", "dual"].includes(args[0].value)
        )
          rows = [
            [
              ...[
                "fixture",
                "Example",
                JSON.stringify([{ record_name: "host.example.test", zone_id: "zone" }]),
                "user",
                "pass",
                "client",
                "service",
                "mock",
              ].map(text),
              { type: "integer", value: "1" },
              { type: "integer", value: args[0].value === "dual" ? "1" : "0" },
            ],
          ];
        else if (sql.startsWith('update "ddns_profiles"')) updated = true;

        return Response.json({
          baton: null,
          base_url: null,
          results: [
            {
              type: "ok",
              response: {
                type: "execute",
                result: {
                  cols: (rows[0] ?? []).map((_, i) => ({ name: String(i) })),
                  rows,
                  affected_row_count: 0,
                },
              },
            },
            { type: "ok", response: { type: "close" } },
          ],
        });
      },
    },
  ],
});
async function check(path, status, body, headers) {
  const res = await mf.dispatchFetch("https://core.example.test" + path, {
    redirect: "manual",
    method: body ? "POST" : "GET",
    headers,
    body,
  });
  const html = await res.text();
  if (headers?.cookie && res.status === 200)
    assert.match(res.headers.get("cache-control") ?? "", /no-store/, path);
  if (res.headers.has("set-cookie")) cookie = res.headers.get("set-cookie");
  console.log(path.startsWith("/ddns/") ? "/ddns/[redacted]" : path, res.status);
  assert.equal(res.status, status);
  if (status === 303)
    assert.equal(
      res.headers.get("location"),
      path === "/login" ? "/home" : headers?.cookie && path.endsWith("/edit") ? "/users" : "/login",
    );
  return html;
}
try {
  const loginPage = await check("/login", 200);
  assert.match(loginPage, /Login to continue/);
  assert.ok(loginPage.includes('href="/favicon.svg"'));
  await check("/utils/register-root", 404);
  await check("/utils/register-root", 404, "test");
  await check("/home", 303);
  await check("/login", 400, new URLSearchParams({ email: "bad" }));
  await check("/ddns/missing", 404);

  await check("/users/add", 303);
  await check("/", 303);
  await check("/login", 401, new URLSearchParams({ email: "user@example.test", password: "bad" }));
  await check(
    "/login",
    303,
    new URLSearchParams({ email: "user@example.test", password: "password" }),
  );
  assert.match(cookie, /session_token=.*HttpOnly.*Secure|session_token=.*Secure.*HttpOnly/);
  assert.match(
    await check("/home", 200, null, { cookie: cookie.split(";")[0] }),
    /Welcome, .*Example/,
  );
  const authenticated = { cookie: cookie.split(";")[0] };
  for (const [path, expected] of [
    ["/users/add", "generate_password"],
    ["/users", "Platform Users"],
    ["/users/user%40example.test/edit", "Display Name"],
    ["/connected-services", "Example DNS"],
    ["/connected-services/service/edit", "Leave empty"],
    ["/sessions", "Your current session"],
    ["/ddns-profiles", "DDNS Profiles"],
    ["/ddns-profiles/add", "Example DNS"],
    ["/permissions", "Permissions"],
  ]) {
    const html = await check(path, 200, null, authenticated);
    assert.ok(html.includes(expected), path);
    assert.ok(
      !html.includes("private-key-fixture") &&
        !html.includes(user[3].base64) &&
        !html.includes("controls.js"),
      path,
    );
    assert.ok(html.includes("Manage Users"), path);
  }
  for (const path of [
    "/users/user%40example.test/delete",
    "/sessions/example/delete",
    "/connected-services/service/delete",
    "/ddns-profiles/example/delete",
  ]) {
    await check(path, 405, null, authenticated);
  }
  const selfDelete = await check(
    "/users/user%40example.test/delete",
    200,
    new URLSearchParams(),
    authenticated,
  );
  assert.match(selfDelete, /current user/);
  const invalid = await check(
    "/ddns-profiles/add",
    200,
    new URLSearchParams({ profile_name: "" }),
    authenticated,
  );
  assert.match(invalid, /Validation Error/);
  await check("/users/add", 400, new URLSearchParams({ label: "missing option" }), authenticated);
  await check("/ddns-profiles/add", 303, new URLSearchParams({ profile_name: "" }));

  const edit = "/users/user%40example.test/edit";
  const changes = (email, label = "Changed", id = "u") => new URLSearchParams({ email, label, id });
  await check(edit, 303, changes("changed@example.test"));
  await check(
    "/users/taken%40example.test/edit",
    403,
    changes("changed@example.test", "Bad", "other"),
    authenticated,
  );
  await check(edit, 409, changes("changed@example.test", "Bad", "other"), authenticated);
  assert.match(await check(edit, 200, changes("invalid"), authenticated), /valid email/);
  assert.match(
    await check(edit, 200, changes("user@example.test", "   "), authenticated),
    /display name/,
  );
  assert.match(
    await check(edit, 200, changes("TAKEN@example.test"), authenticated),
    /already in use/,
  );
  assert.match(await check(edit, 200, changes("root@example.test"), authenticated), /reserved/);
  await check(edit, 303, changes("Changed@Example.test", "  New name  "), authenticated);
  const saved = await check("/users/changed%40example.test/edit", 200, null, authenticated);
  assert.match(saved, /New name/);
  assert.match(saved, /changed@example.test/);
  user[0] = text("r");
  user[1] = text("root@example.test");
  assert.match(
    await check(
      "/users/root%40example.test/edit",
      200,
      changes("other@example.test", "Root", "r"),
      authenticated,
    ),
    /root email cannot/,
  );
  await check(
    "/users/changed%40example.test/edit",
    303,
    changes("changed@example.test", "Edited by root"),
    authenticated,
  );
  assert.match(await check("/users", 200, null, authenticated), /Edited by root/);
  await check("/logout", 303, "logout", authenticated);
  await check("/home", 303, null, authenticated);
  const headers = {
    authorization: "Basic " + btoa("user:pass"),
    "user-agent": "client",
  };
  await check("/ddns/fixture", 401);
  await check("/ddns/fixture", 403, null, {
    authorization: headers.authorization,
  });
  await check("/ddns/fixture", 400, null, headers);
  assert.equal(await check("/ddns/fixture?ip=192.0.2.1", 200, "test", headers), "OK");
  assert.ok(dns && updated);
  updated = false;
  await check("/ddns/dual?ipv4=192.0.2.1", 400, null, headers);
  assert.equal(await check("/ddns/dual?ipv4=192.0.2.1&ipv6=2001:db8::1", 200, null, headers), "OK");
  assert.ok(aaaa && updated);
} finally {
  await mf.dispose();
  profiles.close();
}
