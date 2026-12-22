import type { AdminRequest } from "./request.server";

import { db } from "@/lib/db/index.ts";
import { ConnectedServicesTable } from "@/lib/db/schemas/connected_services.table.ts";
import { and, eq } from "drizzle-orm";

export async function load(ctx: AdminRequest) {
  const { user: currentUser } = ctx.context;

  const connectedServiceResponse = await db
    .select()
    .from(ConnectedServicesTable)
    .where(
      and(
        eq(ConnectedServicesTable.owned_by, currentUser.id),
        eq(ConnectedServicesTable.id, ctx.params.id),
      ),
    );

  if (connectedServiceResponse.length === 0) {
    return { view: "missing" as const, params: ctx.params };
  }

  const connectedService = connectedServiceResponse[0];

  // Perform the deletion
  await db
    .delete(ConnectedServicesTable)
    .where(
      and(
        eq(ConnectedServicesTable.owned_by, currentUser.id),
        eq(ConnectedServicesTable.id, ctx.params.id),
      ),
    );

  return {
    view: "deleted" as const,
    connectedService: {
      service_label: connectedService.service_label,
      service_type: connectedService.service_type,
    },
    params: ctx.params,
  };
}
