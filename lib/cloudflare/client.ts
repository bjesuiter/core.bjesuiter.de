import { apiCloudflareCom } from "@contracts/api.cloudflare.com/api.cloudflare.com.ts";
import { initClient } from "@ts-rest/core";

export function createCloudflareClient(token: string) {
  return initClient(apiCloudflareCom, {
    baseUrl: "https://api.cloudflare.com/client/v4",
    baseHeaders: { authorization: `Bearer ${token}` },
  });
}

export type CloudflareClient = ReturnType<typeof createCloudflareClient>;
