import type { AdminRequest } from "./request.server";

import { db } from "@/lib/db/index.ts";
import { SessionsTable } from "@/lib/db/schemas/sessions.table.ts";
import { isRootEmail } from "@/src/server/users.server";
import { and, eq } from "drizzle-orm";

export async function load({ params, context: { user, session: current } }: AdminRequest) {
  // Prevent deleting the current session
  if (params.sessionId === current.id) return { view: "current" as const };

  const [session] = await db
    .delete(SessionsTable)
    .where(
      and(
        eq(SessionsTable.id, params.sessionId),
        isRootEmail(user.email) ? undefined : eq(SessionsTable.userId, user.id),
      ),
    )
    .returning({ userId: SessionsTable.userId });
  if (!session) return { view: "missing" as const, params };

  return { view: "deleted" as const, params, session };
}
