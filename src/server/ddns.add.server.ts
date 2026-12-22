import type { AdminRequest } from "./request.server";
import z from "zod/v4";

import { db } from "@/lib/db/index.ts";
import { DDNSProfilesTable } from "@/lib/db/schemas/ddns_profiles.table.ts";
import { ConnectedServicesTable } from "@/lib/db/schemas/connected_services.table.ts";
import { generateSecureRandomString } from "@/utils/auth_helpers.ts";
import { eq } from "drizzle-orm";

const DnsRecordSchema = z.object({
  record_name: z.string().min(1),
  zone_id: z.string().min(1),
});

const DDNSProfileFormSchema = z.object({
  profile_name: z.string().min(1),
  connected_service_id: z.uuid(),
  dns_records: z.string().transform((str, ctx) => {
    try {
      const parsed = JSON.parse(str);
      const result = z.array(DnsRecordSchema).safeParse(parsed);
      if (!result.success) {
        ctx.addIssue({
          code: "custom",
          message: "Invalid DNS records format",
        });
        return z.NEVER;
      }
      return result.data;
    } catch {
      ctx.addIssue({
        code: "custom",
        message: "DNS records must be valid JSON",
      });
      return z.NEVER;
    }
  }),
  allowed_user_agent: z.string().optional(),
});

export async function load(ctx: AdminRequest) {
  const { user } = ctx.context;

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

    // Generate credentials
    const ddnsUsername = generateSecureRandomString();
    const ddnsPassword = generateSecureRandomString();
    const profileId = crypto.randomUUID();
    const now = new Date().toISOString();

    // Insert into DB
    await db.insert(DDNSProfilesTable).values({
      id: profileId,
      profileName: parsedInput.data.profile_name,
      dnsRecords: parsedInput.data.dns_records,
      connectedServiceId: parsedInput.data.connected_service_id,
      ddnsUsername: ddnsUsername,
      ddnsPassword: ddnsPassword,
      allowedUserAgent: parsedInput.data.allowed_user_agent || null,
      createdAt: now,
      updatedAt: now,
      ownedBy: user.id,
    });

    return {
      view: "created" as const,
      input: parsedInput.data,
      profileId,
      ddnsUsername,
      ddnsPassword,
      origin: new URL(ctx.request.url).origin,
    };
  }

  // RENDER FORM
  return {
    view: "form" as const,
    connectedServices: connectedServices.map(({ id, service_label, service_type }) => ({
      id,
      service_label,
      service_type,
    })),
  };
}
