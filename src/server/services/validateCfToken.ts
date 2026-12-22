import { createCloudflareClient } from "@/lib/cloudflare/client.ts";

// Verification can succeed for a disabled or expired token, so check its status too.
export async function validateCfToken(token: string) {
  const { status, body } = await createCloudflareClient(token).user.tokens.verify();
  return status === 200 && body.success && body.result?.status === "active";
}
