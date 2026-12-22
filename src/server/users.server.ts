import { db } from "@/lib/db/index.ts";
import { UsersTable } from "@/lib/db/schemas/users.table.ts";
import { asc } from "drizzle-orm";

export async function load() {
  // TODO: Add pagination controls on the frontend
  const users = await db
    .select({ id: UsersTable.id, email: UsersTable.email, label: UsersTable.label })
    .from(UsersTable)
    .orderBy(asc(UsersTable.email))
    .limit(100)
    .offset(0);

  return { users };
}
