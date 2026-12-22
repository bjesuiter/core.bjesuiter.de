import type { AdminRequest } from "./request.server";

import { db } from "@/lib/db/index.ts";
import { ConnectedServicesTable } from "@/lib/db/schemas/connected_services.table.ts";
import { DDNSProfilesTable } from "@/lib/db/schemas/ddns_profiles.table.ts";
import { and, eq } from "drizzle-orm";

export async function load({ params, context: { user } }: AdminRequest) {
  const ownService = and(
    eq(ConnectedServicesTable.owned_by, user.id),
    eq(ConnectedServicesTable.id, params.id),
  );
  const [connectedService] = await db
    .select({
      service_label: ConnectedServicesTable.service_label,
      service_type: ConnectedServicesTable.service_type,
    })
    .from(ConnectedServicesTable)
    .where(ownService);
  if (!connectedService) return { view: "missing" as const, params };

  const profileCount = await db.$count(
    DDNSProfilesTable,
    eq(DDNSProfilesTable.connectedServiceId, params.id),
  );
  if (profileCount > 0) return { view: "in-use" as const, connectedService, profileCount };

  await db.delete(ConnectedServicesTable).where(ownService);
  return { view: "deleted" as const, connectedService, params };
}
