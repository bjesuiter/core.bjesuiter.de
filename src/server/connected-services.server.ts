import type { UserFrontend } from "@/lib/db/schemas/users.table";

import { db } from "@/lib/db/index.ts";
import { ConnectedServicesTable } from "@/lib/db/schemas/connected_services.table.ts";

import { desc, eq } from "drizzle-orm";
import { itemsPerPage, pageCount } from "@/src/pagination";

export async function load(user: UserFrontend, page: number) {
  const visible = eq(ConnectedServicesTable.owned_by, user.id);
  const [services, total] = await Promise.all([
    db
      .select({
        id: ConnectedServicesTable.id,
        service_label: ConnectedServicesTable.service_label,
        service_type: ConnectedServicesTable.service_type,
        created_at: ConnectedServicesTable.created_at,
      })
      .from(ConnectedServicesTable)
      .orderBy(desc(ConnectedServicesTable.created_at))
      .where(visible)
      .limit(itemsPerPage)
      .offset(page * itemsPerPage),
    db.$count(ConnectedServicesTable, visible),
  ]);

  return { page, pageCount: pageCount(total), services };
}
