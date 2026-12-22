import { envStore } from "@/utils/env_store.ts";
import { createClient } from "@libsql/client/web";
import { drizzle } from "drizzle-orm/libsql";

const turso = createClient({
  url: envStore.CORE_DATABASE_URL,
  authToken: envStore.TURSO_AUTH_TOKEN,
});
export const db = drizzle(turso, { casing: "snake_case" });
