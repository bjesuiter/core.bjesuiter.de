import { and, eq, ne, notExists, sql } from "drizzle-orm";
import z from "zod/v4";
import { db } from "@/lib/db";
import { dbSafeExecute } from "@/lib/db/neverthrow/helpers";
import { UsersTable } from "@/lib/db/schemas/users.table";
import { envStore } from "@/utils/env_store";
import { canEditUser } from "@/src/server/users.server";
import type { AdminRequest } from "@/src/server/request.server";

const profile = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  label: z.string().trim().min(1),
});

export async function load({ request, params, context }: AdminRequest) {
  const result = await dbSafeExecute(
    db
      .select({ id: UsersTable.id, email: UsersTable.email, label: UsersTable.label })
      .from(UsersTable)
      .where(eq(UsersTable.email, params.email))
      .limit(1),
  );
  if (result.isErr()) return { view: "error" as const };
  const [user] = result.value;
  if (!user) return { view: "missing" as const };
  if (!canEditUser(context.user, user.id)) return new Response("Forbidden", { status: 403 });

  const rootEmail = envStore.CORE_ROOT_USER_EMAIL.toLowerCase();
  const isRoot = user.email.toLowerCase() === rootEmail;
  const form = (error = "", values = user) => ({
    view: "form" as const,
    user: values,
    isRoot,
    error,
  });
  if (request.method !== "POST") return form();
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    return new Response("Forbidden", { status: 403 });
  const body = await request.formData();
  if (body.get("id") !== user.id)
    return new Response("User changed. Reload the page.", { status: 409 });
  const input = { email: body.get("email"), label: body.get("label") };
  const parsed = profile.safeParse(input);
  const values = {
    id: user.id,
    email: typeof input.email === "string" && !isRoot ? input.email : user.email,
    label: typeof input.label === "string" ? input.label : "",
  };
  if (!parsed.success) return form("Enter a valid email address and a display name.", values);
  if (isRoot && parsed.data.email !== rootEmail)
    return form("The root email cannot be changed.", values);
  if (!isRoot && parsed.data.email === rootEmail)
    return form("This email address is reserved.", values);

  // The existing schema has no unique email index. Check availability in the write itself.
  const taken = db
    .select({ id: UsersTable.id })
    .from(UsersTable)
    .where(and(ne(UsersTable.id, user.id), eq(sql`lower(${UsersTable.email})`, parsed.data.email)));
  const saved = await dbSafeExecute(
    db
      .update(UsersTable)
      .set({ label: parsed.data.label, email: isRoot ? user.email : parsed.data.email })
      .where(and(eq(UsersTable.id, user.id), eq(UsersTable.email, user.email), notExists(taken)))
      .returning({ id: UsersTable.id }),
  );
  if (saved.isErr()) return form("Could not save changes. Please try again.", values);
  if (!saved.value.length)
    return form("Email already in use or profile changed. Reload and try again.", values);
  return new Response(null, { status: 303, headers: { location: "/users" } });
}
