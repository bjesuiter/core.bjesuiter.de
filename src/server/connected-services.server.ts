import type { UserFrontend } from "@/lib/db/schemas/users.table";

import { db } from "@/lib/db/index.ts";
import { ConnectedServicesTable } from "@/lib/db/schemas/connected_services.table.ts";

import { desc, eq } from "drizzle-orm";
import { appTracer } from "@/lib/opentelemetry/app-tracer.ts";

const itemsPerPage = 100;

export async function load(user: UserFrontend, page: number) {
  const services = await appTracer.startActiveSpan("loadConnectedServices", async (span) => {
    console.time("loadConnectedServicesFromDb");
    const dbResult = await db
      .select({
        id: ConnectedServicesTable.id,
        service_label: ConnectedServicesTable.service_label,
        service_type: ConnectedServicesTable.service_type,
        created_at: ConnectedServicesTable.created_at,
      })
      .from(ConnectedServicesTable)
      .orderBy(desc(ConnectedServicesTable.created_at))
      .where(eq(ConnectedServicesTable.owned_by, user.id))
      .limit(itemsPerPage)
      .offset(page * itemsPerPage);
    console.timeEnd("loadConnectedServicesFromDb");
    span.end();
    return dbResult;
  });

  return { services };
}
