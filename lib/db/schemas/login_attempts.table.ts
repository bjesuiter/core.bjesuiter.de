import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const LoginAttemptsTable = sqliteTable("login_attempts", {
  client: text().primaryKey(),
  failures: integer().notNull(),
  // Milliseconds since 1970. Also the time of the last attempt if there was no delay.
  blockedUntil: integer().notNull(),
});
