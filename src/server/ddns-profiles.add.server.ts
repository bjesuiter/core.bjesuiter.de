import type { AdminRequest } from "./request.server";
import { createProfile, loadOwnServices, parseProfileForm } from "./ddns-profile-form.server";

const defaults = {
  profile_name: "",
  connected_service_id: "",
  dns_records: `[
  {
    "record_name": "home.example.com",
    "zone_id": "abc123..."
  }
]`,
  allowed_user_agent: "",
  ipv4_enabled: true,
  ipv6_enabled: false,
};

export async function load({ request, context: { user } }: AdminRequest) {
  const connectedServices = await loadOwnServices(user.id);
  const form = (values = defaults, error = "") => ({
    view: "form" as const,
    values,
    error,
    connectedServices,
  });
  if (request.method !== "POST") return form();

  const { values, input, error } = await parseProfileForm(request, connectedServices);
  if (!input) return form(values, error);
  return createProfile(user.id, input, request);
}
