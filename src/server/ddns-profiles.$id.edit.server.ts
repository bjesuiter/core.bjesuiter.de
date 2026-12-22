import type { AdminRequest } from "./request.server";
import z from "zod/v4";

import { db } from "@/lib/db/index.ts";
import { DDNSProfilesTable } from "@/lib/db/schemas/ddns_profiles.table.ts";
import { ConnectedServicesTable } from "@/lib/db/schemas/connected_services.table.ts";
import { and, eq } from "drizzle-orm";
import { DDNSProfileFormSchema } from "@/schemas/ddns/profileForm.ts";

export async function load(ctx: AdminRequest) {
  const { user } = ctx.context;

  // Fetch the existing DDNS profile
  const profileSqlCondition = and(
    eq(DDNSProfilesTable.ownedBy, user.id),
    eq(DDNSProfilesTable.id, ctx.params.id),
  );

  const profileResponse = await db.select().from(DDNSProfilesTable).where(profileSqlCondition);

  if (profileResponse.length === 0) {
    return { view: "missing" as const, params: ctx.params };
  }

  const profile = profileResponse[0];

  // Load user's connected services for dropdown
  const connectedServices = await db
    .select()
    .from(ConnectedServicesTable)
    .where(eq(ConnectedServicesTable.owned_by, user.id));

  // HANDLE POST REQUEST
  if (ctx.request.method === "POST") {
    const formData = await ctx.request.formData();
    const parsedInput = DDNSProfileFormSchema.safeParse(Object.fromEntries(formData));

    if (!parsedInput.success) {
      return {
        view: "invalid" as const,
        validation: JSON.stringify(z.treeifyError(parsedInput.error), null, 2),
      };
    }

    // Update the profile
    await db
      .update(DDNSProfilesTable)
      .set({
        profileName: parsedInput.data.profile_name,
        dnsRecords: parsedInput.data.dns_records,
        connectedServiceId: parsedInput.data.connected_service_id,
        allowedUserAgent: parsedInput.data.allowed_user_agent || null,
        ipv4Enabled: parsedInput.data.ipv4_enabled,
        ipv6Enabled: parsedInput.data.ipv6_enabled,
        lastUsedAt: null,
        updatedAt: new Date().toISOString(),
      })
      .where(profileSqlCondition);

    return { view: "updated" as const, input: parsedInput.data };
  }

  // RENDER FORM with pre-populated data
  return {
    view: "form" as const,
    profile: {
      id: profile.id,
      ddnsUsername: profile.ddnsUsername,
      profileName: profile.profileName,
      connectedServiceId: profile.connectedServiceId,
      dnsRecords: profile.dnsRecords,
      allowedUserAgent: profile.allowedUserAgent,
      ipv4Enabled: profile.ipv4Enabled,
      ipv6Enabled: profile.ipv6Enabled,
    },
    connectedServices: connectedServices.map(({ id, service_label, service_type }) => ({
      id,
      service_label,
      service_type,
    })),
    origin: new URL(ctx.request.url).origin,
  };
}
