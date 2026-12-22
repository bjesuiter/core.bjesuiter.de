import type { AdminRequest } from "./request.server";

import { db } from "@/lib/db/index.ts";
import { DDNSProfilesTable } from "@/lib/db/schemas/ddns_profiles.table.ts";
import { and, eq } from "drizzle-orm";

export async function load(ctx: AdminRequest) {
  const { user } = ctx.context;

  const profileResponse = await db
    .select()
    .from(DDNSProfilesTable)
    .where(and(eq(DDNSProfilesTable.ownedBy, user.id), eq(DDNSProfilesTable.id, ctx.params.id)));

  if (profileResponse.length === 0) {
    return { view: "missing" as const, params: ctx.params };
  }

  const profile = profileResponse[0];

  // Perform the deletion
  await db
    .delete(DDNSProfilesTable)
    .where(and(eq(DDNSProfilesTable.ownedBy, user.id), eq(DDNSProfilesTable.id, ctx.params.id)));

  return {
    view: "deleted" as const,
    profile: {
      profileName: profile.profileName,
      ddnsUsername: profile.ddnsUsername,
      dnsRecords: profile.dnsRecords,
    },
    params: ctx.params,
  };
}
