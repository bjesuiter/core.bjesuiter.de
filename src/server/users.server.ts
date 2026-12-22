import { envStore } from "@/utils/env_store";
import type { UserFrontend } from "@/lib/db/schemas/users.table";
import { db } from "@/lib/db/index.ts";
import { UsersTable } from "@/lib/db/schemas/users.table.ts";
import { asc } from "drizzle-orm";

export function canEditUser(actor: UserFrontend, id: string) {
  return (
    actor.id === id || actor.email.toLowerCase() === envStore.CORE_ROOT_USER_EMAIL.toLowerCase()
  );
}

export async function load(actor: UserFrontend) {
  // TODO: Add pagination controls on the frontend
  const users = await db
    .select({ id: UsersTable.id, email: UsersTable.email, label: UsersTable.label })
    .from(UsersTable)
    .orderBy(asc(UsersTable.email))
    .limit(100)
    .offset(0);

  return { users: users.map((user) => ({ ...user, canEdit: canEditUser(actor, user.id) })) };
}
