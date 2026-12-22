import { format } from "date-fns";

import { db } from "@/lib/db/index.ts";
import { SessionsTable } from "@/lib/db/schemas/sessions.table.ts";
import { desc, eq } from "drizzle-orm";
import { type UserFrontend, UsersTable } from "@/lib/db/schemas/users.table.ts";
import { isRootEmail } from "@/src/server/users.server";
import { itemsPerPage, pageCount } from "@/src/pagination";

export async function load(user: UserFrontend, sessionId: string, page: number) {
  const visible = isRootEmail(user.email) ? undefined : eq(SessionsTable.userId, user.id);
  const [sessions, total] = await Promise.all([
    db
      .select({
        userId: SessionsTable.userId,
        userEmail: UsersTable.email,
        createdAt: SessionsTable.createdAt,
        sessionId: SessionsTable.id,
      })
      .from(SessionsTable)
      .leftJoin(UsersTable, eq(SessionsTable.userId, UsersTable.id))
      .where(visible)
      .orderBy(desc(SessionsTable.createdAt))
      .limit(itemsPerPage)
      .offset(page * itemsPerPage),
    db.$count(SessionsTable, visible),
  ]);

  return {
    page,
    sessions: sessions.map((row) => ({
      ...row,
      createdAt: format(row.createdAt, "yyyy-MM-dd HH:mm:ss"),
    })),
    pageCount: pageCount(total),
    currentSession: { id: sessionId },
  };
}
