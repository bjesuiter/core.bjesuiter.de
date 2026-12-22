import type { AdminRequest } from "./request.server";
import {
  createProfile,
  loadOwnServices,
  parseProfileForm,
  toFormValues,
} from "./ddns-profile-form.server";

import { db } from "@/lib/db/index.ts";
import { DDNSProfilesTable } from "@/lib/db/schemas/ddns_profiles.table.ts";
import { and, eq } from "drizzle-orm";

export async function load({ request, params, context: { user } }: AdminRequest) {
  const [source] = await db
    .select()
    .from(DDNSProfilesTable)
    .where(and(eq(DDNSProfilesTable.ownedBy, user.id), eq(DDNSProfilesTable.id, params.id)));
  if (!source) return { view: "missing" as const, params };

  const connectedServices = await loadOwnServices(user.id);
  const defaults = { ...toFormValues(source), profile_name: `${source.profileName} Copy` };
  const form = (values = defaults, error = "") => ({
    view: "form" as const,
    values,
    error,
    sourceName: source.profileName,
    connectedServices,
  });
  if (request.method !== "POST") return form();

  const { values, input, error } = await parseProfileForm(request, connectedServices);
  if (!input) return form(values, error);

  const existing = await db
    .select({ id: DDNSProfilesTable.id })
    .from(DDNSProfilesTable)
    .where(
      and(
        eq(DDNSProfilesTable.ownedBy, user.id),
        eq(DDNSProfilesTable.profileName, input.profile_name),
      ),
    )
    .limit(1);
  if (existing.length)
    return form(values, `A profile with the name "${input.profile_name}" already exists.`);

  return createProfile(user.id, input, request);
}
