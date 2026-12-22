import { registerUser } from "@/utils/user_utils.ts";

/**
 * Utility function to register a user to the database.
 * Bootstrap the configured Turso root user.
 */
export async function load() {
  if (process.env.STAGE !== "local") {
    return new Response("Not found", { status: 404 });
  }

  const label = process.env.CORE_ROOT_USER_LABEL;
  if (!label) {
    return new Response("CORE_ROOT_USER_LABEL is not set", { status: 500 });
  }

  const email = process.env.CORE_ROOT_USER_EMAIL;
  if (!email) {
    return new Response("CORE_ROOT_USER_EMAIL is not set", { status: 500 });
  }

  const pass = process.env.CORE_ROOT_USER_PASSWORD;
  if (!pass) {
    return new Response("CORE_ROOT_USER_PASSWORD is not set", { status: 500 });
  }

  await registerUser(email, label, pass);

  return {};
}
