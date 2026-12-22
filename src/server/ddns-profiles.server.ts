import { format } from "date-fns";
import type { UserFrontend } from "@/lib/db/schemas/users.table";

import { db } from "@/lib/db/index.ts";
import { DDNSProfilesTable } from "@/lib/db/schemas/ddns_profiles.table.ts";
import { ConnectedServicesTable } from "@/lib/db/schemas/connected_services.table.ts";

import { and, desc, eq } from "drizzle-orm";

const itemsPerPage = 100;

export async function load(user: UserFrontend, page: number) {
  const profiles = await db
    .select({
      id: DDNSProfilesTable.id,
      profileName: DDNSProfilesTable.profileName,
      dnsRecords: DDNSProfilesTable.dnsRecords,
      ddnsUsername: DDNSProfilesTable.ddnsUsername,
      connectedServiceId: DDNSProfilesTable.connectedServiceId,
      serviceLabel: ConnectedServicesTable.service_label,
      lastUsed: DDNSProfilesTable.lastUsedAt,
      createdAt: DDNSProfilesTable.createdAt,
      updatedAt: DDNSProfilesTable.updatedAt,
    })
    .from(DDNSProfilesTable)
    .leftJoin(
      ConnectedServicesTable,
      and(
        eq(DDNSProfilesTable.connectedServiceId, ConnectedServicesTable.id),
        eq(DDNSProfilesTable.ownedBy, ConnectedServicesTable.owned_by),
      ),
    )
    .where(eq(DDNSProfilesTable.ownedBy, user.id))
    .orderBy(desc(DDNSProfilesTable.createdAt))
    .limit(itemsPerPage)
    .offset(page * itemsPerPage);

  return {
    page,
    itemsPerPage,
    profiles: profiles.map((row) => ({
      ...row,
      createdAt: format(row.createdAt, "yyyy-MM-dd HH:mm"),
      updatedAt: format(row.updatedAt, "yyyy-MM-dd HH:mm"),
      lastUsed: row.lastUsed ? format(row.lastUsed, "yyyy-MM-dd HH:mm") : null,
    })),
  };
}
