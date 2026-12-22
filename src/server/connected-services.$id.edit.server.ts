import type { AdminRequest } from "./request.server";

import { db } from "@/lib/db/index.ts";
import { ConnectedServicesTable } from "@/lib/db/schemas/connected_services.table.ts";

import { and, eq } from "drizzle-orm";
import z from "zod/v4";
import { encryptSecret } from "@/utils/encryption.ts";
import { envStore } from "@/utils/env_store.ts";
import { validateCfToken } from "@/src/server/services/validateCfToken.ts";

const EditConnectedServiceSchema = z.object({
  api_key: z.string().optional(),
  service_label: z.string().optional(),
});

export async function load(ctx: AdminRequest) {
  // Fetch the existing connected service

  const { user: currentUser } = ctx.context;

  const connectedServiceSqlCondition = and(
    eq(ConnectedServicesTable.owned_by, currentUser.id),
    eq(ConnectedServicesTable.id, ctx.params.id),
  );

  const connectedServiceResponse = await db
    .select()
    .from(ConnectedServicesTable)
    .where(connectedServiceSqlCondition);

  if (connectedServiceResponse.length === 0) {
    return { view: "missing" as const, params: ctx.params };
  }

  const connectedService = connectedServiceResponse[0];

  // HANDLE POST REQUEST, IF ANY
  if (ctx.request.method === "POST") {
    const formData = await ctx.request.formData();
    const parsedInput = EditConnectedServiceSchema.safeParse(Object.fromEntries(formData));

    if (!parsedInput.success) {
      return new Response(parsedInput.error.message, { status: 400 });
    }

    const apiKey = parsedInput.data.api_key;
    const serviceLabel = parsedInput.data.service_label;

    if (!apiKey && !serviceLabel) {
      return { view: "unchanged" as const };
    }

    if (!apiKey) {
      // update only the service label
      await db
        .update(ConnectedServicesTable)
        .set({
          service_label: serviceLabel,
          updated_at: new Date(),
        })
        .where(connectedServiceSqlCondition);
      return { view: "renamed" as const };
    }

    // Validate the new API key based on service type
    switch (connectedService.service_type) {
      case "cloudflare": {
        const cfResult = await validateCfToken(apiKey);
        if (!cfResult) {
          return {
            view: "invalid" as const,
            connectedService: { service_type: connectedService.service_type },
          };
        }
        break;
      }
      default:
        return new Response(`Unknown service type: ${connectedService.service_type}`, {
          status: 400,
        });
    }

    // Update the service
    await db
      .update(ConnectedServicesTable)
      .set({
        api_key: await encryptSecret(apiKey, connectedService.id, envStore.CORE_ENCRYPTION_KEY),
        service_label: serviceLabel,
        updated_at: new Date(),
      })
      .where(connectedServiceSqlCondition);

    return {
      view: "updated" as const,
      serviceLabel,
      connectedService: { service_type: connectedService.service_type },
    };
  }

  // Render the edit form with pre-populated data
  return {
    view: "form" as const,
    connectedService: {
      service_type: connectedService.service_type,
      service_label: connectedService.service_label,
    },
  };
}
