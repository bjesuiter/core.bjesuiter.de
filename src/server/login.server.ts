import { db } from "@/lib/db/index.ts";
import { UsersTable } from "@/lib/db/schemas/users.table.ts";
import { createSession, deleteSession, sessionCookie } from "@/utils/auth.ts";
import { hashPassword, isOutdatedPassword, verifyPassword } from "@/utils/auth_helpers.ts";
import { getUserByEmail, GetUserErrors } from "@/utils/user_utils.ts";
import { and, eq } from "drizzle-orm";
import { clearFailures, startAttempt, tooManyAttempts } from "./login-limit.server";
import z from "zod/v4";

export async function login(req: Request) {
  const form = await req.formData();
  const email = form.get("email")?.toString();
  const password = form.get("password")?.toString();

  const parsedEmail = z.email().toLowerCase().trim().safeParse(email);
  if (!parsedEmail.success) {
    return new Response("Email is required and must be a valid e-mail address", {
      status: 400,
    });
  }

  const parsedPassword = z.string().safeParse(password);
  if (!parsedPassword.success) {
    return new Response("Password is required and must be at least 8 characters long", {
      status: 400,
    });
  }

  const wait = await startAttempt(req);
  if (wait) return tooManyAttempts(wait);

  const userDbResult = await getUserByEmail(parsedEmail.data);
  if (userDbResult.isErr()) {
    if (userDbResult.error !== GetUserErrors.UserNotFound) throw userDbResult.error.innerError;
    console.error("User [redacted] was not found");
    // Take as long as for a known user, so the response time does not reveal the difference.
    await hashPassword(parsedPassword.data);
    // CAUTION: Returning 401 here instead of 404 to avoid leaking information about the existence of the user
    return new Response("User or password is incorrect", { status: 401 });
  }
  const user = userDbResult.value;
  if (!(await verifyPassword(parsedPassword.data, user))) {
    console.error("User [redacted] provided wrong password");
    // Checking an outdated hash is fast. Take as long as for other users.
    if (isOutdatedPassword(user)) await hashPassword(parsedPassword.data);
    return new Response("User or password is incorrect", { status: 401 });
  }

  await clearFailures(req);

  if (isOutdatedPassword(user)) {
    // The old salt in the condition keeps a password that was changed in the meantime.
    await db
      .update(UsersTable)
      .set(await hashPassword(parsedPassword.data))
      .where(and(eq(UsersTable.id, user.id), eq(UsersTable.passwordSalt, user.passwordSalt)))
      .catch(() => console.error("Failed to upgrade a password hash", "[redacted]"));
  }

  const session = await createSession({ userId: user.id });

  // A password change ends the sessions it finds. If it came first, this session is too late.
  const [current] = await db.select().from(UsersTable).where(eq(UsersTable.id, user.id));
  const unchanged = current?.passwordSalt === user.passwordSalt;
  if (!current || !(unchanged || (await verifyPassword(parsedPassword.data, current)))) {
    await deleteSession(session.id);
    return new Response("User or password is incorrect", { status: 401 });
  }

  const headers = new Headers({ "Set-Cookie": sessionCookie(session.token) });
  // TODO: allow user to return to the url he was trying to access before the login prompt
  // If not set, redirect to /home
  headers.set("location", "/home");
  return new Response(null, {
    status: 303, // See Other
    headers,
  });
}
