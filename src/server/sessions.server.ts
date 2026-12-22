import { format } from "date-fns";

import { db } from "@/lib/db/index.ts";
import { SessionsTable } from "@/lib/db/schemas/sessions.table.ts";
import { desc, eq } from "drizzle-orm";
import { UsersTable } from "@/lib/db/schemas/users.table.ts";

const itemsPerPage = 100;

export async function load(sessionId: string, page: number) {
  const sessions = await db
    .select({
      userId: SessionsTable.userId,
      userEmail: UsersTable.email,
      createdAt: SessionsTable.createdAt,
      sessionId: SessionsTable.id,
    })
    .from(SessionsTable)
    .leftJoin(UsersTable, eq(SessionsTable.userId, UsersTable.id))
    .orderBy(desc(SessionsTable.createdAt))
    .limit(itemsPerPage)
    .offset(page * itemsPerPage);

  return {
    page,
    sessions: sessions.map((row) => ({
      ...row,
      createdAt: format(row.createdAt, "yyyy-MM-dd HH:mm:ss"),
    })),
    itemsPerPage,
    currentSession: { id: sessionId },
  };
}
