import { db } from "@/lib/db/index.ts";
import { LoginAttemptsTable } from "@/lib/db/schemas/login_attempts.table.ts";
import { eq, lt, lte, or, sql } from "drizzle-orm";

const freeAttempts = 4;
const firstDelay = 30_000;
const longestDelay = 60 * 60 * 1000;
const forgetAfter = 24 * 60 * 60 * 1000;

/**
 * Counts an attempt as failed before the password is checked, so parallel requests cannot
 * slip through. Call `clearFailures` after a successful check.
 * Returns the seconds to wait if the client is blocked, otherwise 0.
 */
export async function startAttempt(request: Request): Promise<number> {
  const client = clientOf(request);
  const now = Date.now();
  const { failures, blockedUntil } = LoginAttemptsTable;
  const count = sql`case when ${blockedUntil} < ${now - forgetAfter} then 1 else ${failures} + 1 end`;
  // The delay doubles with each failure. The inner min keeps the shift from overflowing.
  const delay = sql`case when ${count} <= ${freeAttempts} then 0
    else min(${firstDelay} << min(${count} - ${freeAttempts + 1}, 20), ${longestDelay}) end`;

  const started = await db
    .insert(LoginAttemptsTable)
    .values({ client, failures: 1, blockedUntil: now })
    .onConflictDoUpdate({
      target: LoginAttemptsTable.client,
      set: { failures: count, blockedUntil: sql`${now} + ${delay}` },
      setWhere: lte(blockedUntil, now),
    })
    .returning({ client: LoginAttemptsTable.client });
  if (started.length) return 0;

  const [blocked] = await db
    .select({ blockedUntil })
    .from(LoginAttemptsTable)
    .where(eq(LoginAttemptsTable.client, client));
  return Math.max(1, Math.ceil(((blocked?.blockedUntil ?? now) - now) / 1000));
}

export async function clearFailures(request: Request) {
  const { client, blockedUntil } = LoginAttemptsTable;
  await db
    .delete(LoginAttemptsTable)
    .where(or(eq(client, clientOf(request)), lt(blockedUntil, Date.now() - forgetAfter)));
}

export function tooManyAttempts(seconds: number) {
  const wait = seconds < 60 ? `${seconds} seconds` : `${Math.ceil(seconds / 60)} minutes`;
  return new Response(`Too many failed attempts. Try again in ${wait}.`, {
    status: 429,
    headers: { "Retry-After": String(seconds) },
  });
}

/** Counting per address instead of per account keeps strangers from locking a user out. */
function clientOf(request: Request): string {
  const address = request.headers.get("cf-connecting-ip") ?? "local";
  if (!address.includes(":")) return address;

  // One IPv6 customer usually controls a whole /64 network.
  const [start, end] = address.split("::").map((part) => (part ? part.split(":") : []));
  const zeros = Array<string>(8)
    .fill("0")
    .slice(start.length + (end?.length ?? 0));
  const network = [...start, ...zeros, ...(end ?? [])]
    .slice(0, 4)
    .map((group) => parseInt(group, 16).toString(16));
  return `${network.join(":")}::/64`;
}
