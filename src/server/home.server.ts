import { env } from "cloudflare:workers";
import type { UserFrontend } from "@/lib/db/schemas/users.table";

export async function load(user: UserFrontend) {
  const deploymentId = env.CF_VERSION_METADATA?.id ?? "unknown";

  return { user: { label: user.label, email: user.email, id: user.id }, deploymentId };
}
