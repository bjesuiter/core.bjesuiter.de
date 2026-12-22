import { db } from "@/lib/db/index.ts";
import { ConnectedServicesTable } from "@/lib/db/schemas/connected_services.table.ts";
import { DDNSProfilesTable } from "@/lib/db/schemas/ddns_profiles.table.ts";
import { SessionsTable } from "@/lib/db/schemas/sessions.table.ts";
import { UserDB, UsersTable } from "@/lib/db/schemas/users.table.ts";
import { eq, sql } from "drizzle-orm";
import { err, ok, Result, ResultAsync } from "neverthrow";
import z from "zod/v4";
import { generateSecureRandomString, hashSecret } from "./auth_helpers.ts";
import { envStore } from "./env_store.ts";
import { dbSafeExecute } from "../lib/db/neverthrow/helpers.ts";
import { DbExecutionError } from "../lib/db/neverthrow/helpers.ts";
export function generateStrongPassword() {
  const password = generateSecureRandomString();
  return password;
}

export enum GetUserErrors {
  UserNotFound = "UserNotFound",
}

export function getUserByEmail(
  email: string,
): ResultAsync<UserDB, GetUserErrors | DbExecutionError> {
  return dbSafeExecute(
    db.select().from(UsersTable).where(eq(UsersTable.email, email)).limit(1).execute(),
  ).andThen((users) => (users.length === 0 ? err(GetUserErrors.UserNotFound) : ok(users[0])));
}

export enum DeleteUserErrors {
  UserNotFound = "UserNotFound",
  UserIsProtected = "UserIsProtected",
  UserOwnsResources = "UserOwnsResources",
}

export async function deleteUser(email: string): Promise<Result<void, DeleteUserErrors>> {
  if (email.toLowerCase() === envStore.CORE_ROOT_USER_EMAIL) {
    return err(DeleteUserErrors.UserIsProtected);
  }

  const [user] = await db
    .select({ id: UsersTable.id })
    .from(UsersTable)
    .where(eq(UsersTable.email, email))
    .limit(1);
  if (!user) return err(DeleteUserErrors.UserNotFound);

  const [services, profiles] = await Promise.all([
    db.$count(ConnectedServicesTable, eq(ConnectedServicesTable.owned_by, user.id)),
    db.$count(DDNSProfilesTable, eq(DDNSProfilesTable.ownedBy, user.id)),
  ]);
  if (services + profiles > 0) return err(DeleteUserErrors.UserOwnsResources);

  await db.batch([
    db.delete(SessionsTable).where(eq(SessionsTable.userId, user.id)),
    db.delete(UsersTable).where(eq(UsersTable.id, user.id)),
  ]);
  return ok(undefined);
}

export enum RegisterUserErrors {
  UserAlreadyExists = "UserAlreadyExists",
  PasswordTooShort = "PasswordTooShort",
  EmailInvalid = "EmailInvalid",
  LabelInvalid = "LabelInvalid",
}

export async function registerUser(
  email: string | FormDataEntryValue | null,
  label: string | FormDataEntryValue | null,
  password: string | FormDataEntryValue | null,
): Promise<Result<UserDB, RegisterUserErrors>> {
  // Step 1: validate email
  const parsedEmail = z.email().toLowerCase().trim().safeParse(email);
  if (parsedEmail.success === false) {
    return err(RegisterUserErrors.EmailInvalid);
  }

  // Step 2: validate password
  const parsedPassword = z.string().min(8).safeParse(password);
  if (parsedPassword.success === false) {
    return err(RegisterUserErrors.PasswordTooShort);
  }

  // Step 3: validate label
  const parsedLabel = z.string().min(1).safeParse(label);
  if (parsedLabel.success === false) {
    return err(RegisterUserErrors.LabelInvalid);
  }

  // Step 4: generate salt for the new user
  const salt = generateSecureRandomString();
  const passwordPlusSalt = password + salt;

  const passwordHash = await hashSecret(passwordPlusSalt);

  const newUser: UserDB = {
    id: crypto.randomUUID(),
    label: parsedLabel.data,
    email: parsedEmail.data,
    passwordHash: passwordHash,
    passwordSalt: salt,
  };

  // The existing schema has no unique email index. Check availability in the write itself.
  const inserted = await db.all(sql`
    insert into ${UsersTable} (id, email, label, password_hash, password_salt)
    select ${newUser.id}, ${newUser.email}, ${newUser.label},
      ${sql.param(passwordHash, UsersTable.passwordHash)}, ${newUser.passwordSalt}
    where not exists (
      select 1 from ${UsersTable} where lower(${UsersTable.email}) = ${newUser.email}
    )
    returning id`);
  if (!inserted.length) return err(RegisterUserErrors.UserAlreadyExists);

  return ok(newUser);
}
