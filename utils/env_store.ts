import { z } from "zod/v4";

const envSchema = z.object({
  CLOUDFLARE_DDNS_API_TOKEN: z.string().optional(),
  STAGE: z.enum(["local", "github_actions", "workers"]),
  CORE_ROOT_USER_EMAIL: z.email(),
  CORE_ROOT_USER_LABEL: z.string(),
  CORE_ROOT_USER_PASSWORD: z.string(),
  CORE_DATABASE_URL: z.string(),
  TURSO_AUTH_TOKEN: z.string(),
});

export const envStore = envSchema.parse(process.env);
export const isProduction = envStore.STAGE !== "local";
export const isRunningLocally = !isProduction;
