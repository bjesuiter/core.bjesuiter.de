import type { AdminRequest } from "./request.server";

import { db } from "@/lib/db/index.ts";
import { SessionsTable } from "@/lib/db/schemas/sessions.table.ts";
import { eq } from "drizzle-orm";

export async function load(ctx: AdminRequest) {
  const { session: currentSession } = ctx.context;

  // Prevent deleting the current session
  if (ctx.params.sessionId === currentSession.id) {
    return { view: "current" as const };
  }

  const sessionResponse = await db
    .select()
    .from(SessionsTable)
    .where(eq(SessionsTable.id, ctx.params.sessionId));

  if (sessionResponse.length === 0) {
    return { view: "missing" as const, params: ctx.params };
  }

  const session = sessionResponse[0];

  // Perform the deletion
  await db.delete(SessionsTable).where(eq(SessionsTable.id, ctx.params.sessionId));

  return { view: "deleted" as const, params: ctx.params, session: { userId: session.userId } };
}
