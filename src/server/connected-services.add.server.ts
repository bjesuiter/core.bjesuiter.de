import type { AdminRequest } from "./request.server";
import z from "zod/v4";

import { addCloudflareConnection } from "@/src/server/services/addCloudflareConnection.ts";

const ConnectedServiceSchema = z.object({
  service_type: z.enum(["cloudflare"]),
  api_key: z.string(),
  service_label: z.string(),
});
export async function load(ctx: AdminRequest) {
  // HANDLE POST REQUEST, IF ANY
  if (ctx.request.method === "POST") {
    const formData = await ctx.request.formData();
    const parsedInput = ConnectedServiceSchema.safeParse(Object.fromEntries(formData));
    if (!parsedInput.success) {
      return new Response(parsedInput.error.message, { status: 400 });
    }
    const serviceType = parsedInput.data.service_type;
    const apiKey = parsedInput.data.api_key;
    const serviceLabel = parsedInput.data.service_label;

    const { user } = ctx.context;

    switch (serviceType) {
      case "cloudflare": {
        // returns direct error responses to be passed to the client, or a {data: any} object to be passed to the page render function
        const cfResult = await addCloudflareConnection(apiKey, user.id, serviceLabel);

        if (typeof cfResult === "object" && "data" in cfResult) {
          const status = cfResult.data?.status;
          const serviceType = cfResult.data?.service_type;
          const serviceLabel = cfResult.data?.service_label;

          if (status === "service_added") {
            return { view: "created" as const, serviceType, serviceLabel };
          }
        } else {
          return cfResult;
        }
        break;
      }
      default:
        return new Response(`Unknown service type: ${serviceType}`, {
          status: 400,
        });
    }
  }

  return { view: "form" as const };
}
