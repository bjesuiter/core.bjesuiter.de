import type { AdminRequest } from "./request.server";
import z from "zod/v4";

import { db } from "@/lib/db/index.ts";
import { DDNSProfilesTable } from "@/lib/db/schemas/ddns_profiles.table.ts";
import { ConnectedServicesTable } from "@/lib/db/schemas/connected_services.table.ts";
import { generateSecureRandomString } from "@/utils/auth_helpers.ts";
import { and, eq } from "drizzle-orm";
import { DDNSProfileFormSchema } from "@/schemas/ddns/profileForm.ts";

export async function load(ctx: AdminRequest) {
  const { user } = ctx.context;

  // Fetch the existing DDNS profile to duplicate
  const profileSqlCondition = and(
    eq(DDNSProfilesTable.ownedBy, user.id),
    eq(DDNSProfilesTable.id, ctx.params.id),
  );

  const profileResponse = await db.select().from(DDNSProfilesTable).where(profileSqlCondition);

  if (profileResponse.length === 0) {
    return { view: "missing" as const, params: ctx.params };
  }

  const sourceProfile = profileResponse[0];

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

    // Check if profile name already exists
    const existingProfile = await db
      .select()
      .from(DDNSProfilesTable)
      .where(
        and(
          eq(DDNSProfilesTable.ownedBy, user.id),
          eq(DDNSProfilesTable.profileName, parsedInput.data.profile_name),
        ),
      )
      .limit(1);

    if (existingProfile.length > 0) {
      return { view: "conflict" as const, input: parsedInput.data, params: ctx.params };
    }

    // Generate new credentials
    const ddnsUsername = generateSecureRandomString();
    const ddnsPassword = generateSecureRandomString();
    const profileId = crypto.randomUUID();
    const now = new Date().toISOString();
    const ipv4Enabled = parsedInput.data.ipv4_enabled;
    const ipv6Enabled = parsedInput.data.ipv6_enabled;

    // Insert into DB
    await db.insert(DDNSProfilesTable).values({
      id: profileId,
      profileName: parsedInput.data.profile_name,
      dnsRecords: parsedInput.data.dns_records,
      connectedServiceId: parsedInput.data.connected_service_id,
      ddnsUsername: ddnsUsername,
      ddnsPassword: ddnsPassword,
      allowedUserAgent: parsedInput.data.allowed_user_agent || null,
      lastUsedAt: null,
      createdAt: now,
      updatedAt: now,
      ownedBy: user.id,
      ipv4Enabled: ipv4Enabled,
      ipv6Enabled: ipv6Enabled,
    });

    return {
      view: "created" as const,
      input: parsedInput.data,
      profileId,
      ddnsUsername,
      ddnsPassword,
      origin: new URL(ctx.request.url).origin,
      ipv4Enabled,
      ipv6Enabled,
    };
  }

  // RENDER FORM with pre-populated data from source profile
  return {
    view: "form" as const,
    sourceProfile: {
      profileName: sourceProfile.profileName,
      connectedServiceId: sourceProfile.connectedServiceId,
      dnsRecords: sourceProfile.dnsRecords,
      allowedUserAgent: sourceProfile.allowedUserAgent,
    },
    connectedServices: connectedServices.map(({ id, service_label, service_type }) => ({
      id,
      service_label,
      service_type,
    })),
  };
}
