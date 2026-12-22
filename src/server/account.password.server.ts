import { getRequest } from "@tanstack/react-start/server";
import { and, eq, exists, ne } from "drizzle-orm";
import z from "zod/v4";
import { db } from "@/lib/db";
import { SessionsTable } from "@/lib/db/schemas/sessions.table";
import { UsersTable } from "@/lib/db/schemas/users.table";
import { clearFailures, startAttempt, tooManyAttempts } from "@/src/server/login-limit.server";
import type { AdminRequest } from "@/src/server/request.server";
import { hashPassword, verifyPassword } from "@/utils/auth_helpers";

const passwords = z
  .object({
    current: z.string().min(1, "Enter your current password."),
    new: z.string().min(8, "The new password must be at least 8 characters long."),
    repeat: z.string(),
  })
  .refine((input) => input.new === input.repeat, "The new passwords do not match.")
  .refine(
    (input) => input.new !== input.current,
    "The new password must differ from the current one.",
  );

const form = (error = "") => ({ view: "form" as const, error });

export async function load({ request, context: { user, session } }: AdminRequest) {
  if (request.method !== "POST") return form();
  const body = await request.formData();
  const parsed = passwords.safeParse({
    current: body.get("current_password"),
    new: body.get("new_password"),
    repeat: body.get("repeat_password"),
  });
  if (!parsed.success) return form(parsed.error.issues[0].message);

  // Server functions pass a rebuilt request without the client address.
  const incoming = getRequest();
  const wait = await startAttempt(incoming);
  if (wait) return tooManyAttempts(wait);

  const [stored] = await db
    .select({ passwordHash: UsersTable.passwordHash, passwordSalt: UsersTable.passwordSalt })
    .from(UsersTable)
    .where(eq(UsersTable.id, user.id));
  if (!stored || !(await verifyPassword(parsed.data.current, stored)))
    return form("The current password is incorrect.");
  await clearFailures(incoming);

  const next = await hashPassword(parsed.data.new);
  // The new salt is unique, so the delete only finds it if the update before it took effect.
  const hasNewSalt = db
    .select({ id: UsersTable.id })
    .from(UsersTable)
    .where(and(eq(UsersTable.id, user.id), eq(UsersTable.passwordSalt, next.passwordSalt)));
  const [saved] = await db.batch([
    db
      .update(UsersTable)
      .set(next)
      .where(and(eq(UsersTable.id, user.id), eq(UsersTable.passwordSalt, stored.passwordSalt)))
      .returning({ id: UsersTable.id }),
    db
      .delete(SessionsTable)
      .where(
        and(
          eq(SessionsTable.userId, user.id),
          ne(SessionsTable.id, session.id),
          exists(hasNewSalt),
        ),
      ),
  ]);
  if (!saved.length) return form("The password was changed in the meantime. Please try again.");
  return { view: "changed" as const };
}
