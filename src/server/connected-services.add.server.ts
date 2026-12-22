import type { AdminRequest } from "./request.server";
import z from "zod/v4";

import { db } from "@/lib/db/index.ts";
import { ConnectedServicesTable } from "@/lib/db/schemas/connected_services.table.ts";
import { encryptSecret } from "@/utils/encryption.ts";
import { envStore } from "@/utils/env_store.ts";
import { validateCfToken } from "@/src/server/services/validateCfToken.ts";

const ConnectedServiceSchema = z.object({
  service_type: z.enum(["cloudflare"]),
  api_key: z.string().trim().min(1, "API Key is required"),
  service_label: z.string().trim().min(1, "Service Label is required"),
});

export async function load({ request, context: { user } }: AdminRequest) {
  if (request.method !== "POST") return { view: "form" as const };

  const parsed = ConnectedServiceSchema.safeParse(Object.fromEntries(await request.formData()));
  if (!parsed.success) return new Response(z.prettifyError(parsed.error), { status: 400 });
  if (!(await validateCfToken(parsed.data.api_key)))
    return new Response("Invalid API Key", { status: 400 });

  const id = crypto.randomUUID();
  const now = new Date();
  await db.insert(ConnectedServicesTable).values({
    ...parsed.data,
    id,
    api_key: await encryptSecret(parsed.data.api_key, id, envStore.CORE_ENCRYPTION_KEY),
    owned_by: user.id,
    created_at: now,
    updated_at: now,
  });
  return {
    view: "created" as const,
    serviceType: parsed.data.service_type,
    serviceLabel: parsed.data.service_label,
  };
}
