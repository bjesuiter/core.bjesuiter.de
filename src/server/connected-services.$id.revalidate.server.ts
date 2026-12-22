import type { AdminRequest } from "./request.server";

import { db } from "@/lib/db/index.ts";
import { ConnectedServicesTable } from "@/lib/db/schemas/connected_services.table.ts";
import { and, eq } from "drizzle-orm";
import { validateCfToken } from "@/src/server/services/validateCfToken.ts";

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

  switch (connectedService.service_type) {
    case "cloudflare": {
      const cfResult = await validateCfToken(connectedService.api_key);
      if (!cfResult) {
        return {
          view: "invalid" as const,
          connectedService: { service_type: connectedService.service_type },
          params: ctx.params,
        };
      }
      return {
        view: "valid" as const,
        connectedService: { service_type: connectedService.service_type },
        params: ctx.params,
      };
    }
    default:
      return {
        view: "unsupported" as const,
        params: ctx.params,
        connectedService: { service_type: connectedService.service_type },
      };
  }
}
