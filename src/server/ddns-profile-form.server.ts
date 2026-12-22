import { db } from "@/lib/db/index.ts";
import { ConnectedServicesTable } from "@/lib/db/schemas/connected_services.table.ts";
import { DDNSProfilesTable } from "@/lib/db/schemas/ddns_profiles.table.ts";
import { DDNSProfileFormSchema } from "@/schemas/ddns/profileForm.ts";
import { generateSecureRandomString, hashToken } from "@/utils/auth_helpers.ts";
import { eq } from "drizzle-orm";
import z from "zod/v4";

type ProfileInput = z.output<typeof DDNSProfileFormSchema>;
type OwnService = Awaited<ReturnType<typeof loadOwnServices>>[number];

export function loadOwnServices(userId: string) {
  return db
    .select({
      id: ConnectedServicesTable.id,
      service_label: ConnectedServicesTable.service_label,
      service_type: ConnectedServicesTable.service_type,
    })
    .from(ConnectedServicesTable)
    .where(eq(ConnectedServicesTable.owned_by, userId));
}

export function toFormValues(profile: typeof DDNSProfilesTable.$inferSelect) {
  return {
    profile_name: profile.profileName,
    connected_service_id: profile.connectedServiceId,
    dns_records: JSON.stringify(profile.dnsRecords, null, 2),
    allowed_user_agent: profile.allowedUserAgent ?? "",
    ipv4_enabled: profile.ipv4Enabled,
    ipv6_enabled: profile.ipv6Enabled,
  };
}

/** Returns the submitted text as well, so a rejected form can be shown again. */
export async function parseProfileForm(request: Request, services: OwnService[]) {
  const formData = await request.formData();
  const text = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
  };
  const values = {
    profile_name: text("profile_name"),
    connected_service_id: text("connected_service_id"),
    dns_records: text("dns_records"),
    allowed_user_agent: text("allowed_user_agent"),
    ipv4_enabled: text("ipv4_enabled") === "on",
    ipv6_enabled: text("ipv6_enabled") === "on",
  };
  const parsed = DDNSProfileFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { values, error: z.prettifyError(parsed.error) };
  if (!services.some(({ id }) => id === parsed.data.connected_service_id))
    return { values, error: "Connected service not found" };
  return { values, input: parsed.data };
}

export function profileColumns(input: ProfileInput) {
  return {
    profileName: input.profile_name,
    dnsRecords: input.dns_records,
    connectedServiceId: input.connected_service_id,
    allowedUserAgent: input.allowed_user_agent || null,
    ipv4Enabled: input.ipv4_enabled,
    ipv6Enabled: input.ipv6_enabled,
    updatedAt: new Date().toISOString(),
  };
}

export async function createProfile(userId: string, input: ProfileInput, request: Request) {
  const columns = profileColumns(input);
  const ddnsPassword = generateSecureRandomString();
  const profile = {
    ...columns,
    id: crypto.randomUUID(),
    ddnsUsername: generateSecureRandomString(),
    ddnsPassword: await hashToken(ddnsPassword),
    createdAt: columns.updatedAt,
    ownedBy: userId,
  };
  await db.insert(DDNSProfilesTable).values(profile);
  return {
    view: "created" as const,
    input,
    profileId: profile.id,
    ddnsUsername: profile.ddnsUsername,
    ddnsPassword,
    origin: new URL(request.url).origin,
  };
}
