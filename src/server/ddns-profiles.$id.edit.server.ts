import type { AdminRequest } from "./request.server";
import {
  loadOwnServices,
  parseProfileForm,
  profileColumns,
  toFormValues,
} from "./ddns-profile-form.server";

import { db } from "@/lib/db/index.ts";
import { DDNSProfilesTable } from "@/lib/db/schemas/ddns_profiles.table.ts";
import { and, eq } from "drizzle-orm";

export async function load({ request, params, context: { user } }: AdminRequest) {
  const ownProfile = and(
    eq(DDNSProfilesTable.ownedBy, user.id),
    eq(DDNSProfilesTable.id, params.id),
  );
  const [profile] = await db.select().from(DDNSProfilesTable).where(ownProfile);
  if (!profile) return { view: "missing" as const, params };

  const connectedServices = await loadOwnServices(user.id);
  const form = (values = toFormValues(profile), error = "") => ({
    view: "form" as const,
    values,
    error,
    profile: {
      id: profile.id,
      ddnsUsername: profile.ddnsUsername,
      ipv4Enabled: profile.ipv4Enabled,
      ipv6Enabled: profile.ipv6Enabled,
    },
    connectedServices,
    origin: new URL(request.url).origin,
  });
  if (request.method !== "POST") return form();

  const { values, input, error } = await parseProfileForm(request, connectedServices);
  if (!input) return form(values, error);

  await db.update(DDNSProfilesTable).set(profileColumns(input)).where(ownProfile);
  return { view: "updated" as const, input };
}
