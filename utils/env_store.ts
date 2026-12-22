import { z } from "zod/v4";

const envSchema = z.object({
  STAGE: z.enum(["local", "github_actions", "workers"]),
  // Stored emails are lowercase. Root checks compare against this value.
  CORE_ROOT_USER_EMAIL: z.string().trim().toLowerCase().pipe(z.email()),
  CORE_DATABASE_URL: z.string(),
  TURSO_AUTH_TOKEN: z.string(),
  // Exactly 32 bytes in base64
  CORE_ENCRYPTION_KEY: z.string().regex(/^[A-Za-z0-9+/]{43}=$/),
});

export const envStore = envSchema.parse(process.env);
export const isProduction = envStore.STAGE !== "local";
