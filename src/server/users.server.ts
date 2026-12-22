import { envStore } from "@/utils/env_store";
import type { UserFrontend } from "@/lib/db/schemas/users.table";
import { db } from "@/lib/db/index.ts";
import { UsersTable } from "@/lib/db/schemas/users.table.ts";
import { asc } from "drizzle-orm";
import { itemsPerPage, pageCount } from "@/src/pagination";

export function isRootEmail(email: string) {
  return email.toLowerCase() === envStore.CORE_ROOT_USER_EMAIL;
}

export function canEditUser(actor: UserFrontend, id: string) {
  return actor.id === id || isRootEmail(actor.email);
}

export async function load(actor: UserFrontend, page: number) {
  const [users, total] = await Promise.all([
    db
      .select({ id: UsersTable.id, email: UsersTable.email, label: UsersTable.label })
      .from(UsersTable)
      .orderBy(asc(UsersTable.email))
      .limit(itemsPerPage)
      .offset(page * itemsPerPage),
    db.$count(UsersTable),
  ]);

  const isRoot = isRootEmail(actor.email);
  return {
    page,
    pageCount: pageCount(total),
    canAdd: isRoot,
    users: users.map((user) => ({
      ...user,
      canEdit: canEditUser(actor, user.id),
      canDelete: isRoot && !isRootEmail(user.email),
    })),
  };
}
