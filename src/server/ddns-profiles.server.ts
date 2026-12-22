import { format } from "date-fns";
import type { UserFrontend } from "@/lib/db/schemas/users.table";

import { db } from "@/lib/db/index.ts";
import { DDNSProfilesTable } from "@/lib/db/schemas/ddns_profiles.table.ts";
import { ConnectedServicesTable } from "@/lib/db/schemas/connected_services.table.ts";

import { and, desc, eq } from "drizzle-orm";
import { itemsPerPage, pageCount } from "@/src/pagination";

export async function load(user: UserFrontend, page: number) {
  const visible = eq(DDNSProfilesTable.ownedBy, user.id);
  const [profiles, total] = await Promise.all([
    db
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
      .where(visible)
      .orderBy(desc(DDNSProfilesTable.createdAt))
      .limit(itemsPerPage)
      .offset(page * itemsPerPage),
    db.$count(DDNSProfilesTable, visible),
  ]);

  return {
    page,
    pageCount: pageCount(total),
    profiles: profiles.map((row) => ({
      ...row,
      createdAt: format(row.createdAt, "yyyy-MM-dd HH:mm"),
      updatedAt: format(row.updatedAt, "yyyy-MM-dd HH:mm"),
      lastUsed: row.lastUsed ? format(row.lastUsed, "yyyy-MM-dd HH:mm") : null,
    })),
  };
}
