import type { UserFrontend } from "@/lib/db/schemas/users.table";

export async function load(user: UserFrontend) {
  const deploymentId = process.env.WORKER_VERSION ?? "unknown";

  return { user: { label: user.label, email: user.email, id: user.id }, deploymentId };
}
