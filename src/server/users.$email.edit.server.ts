import type { AdminRequest } from "./request.server";

import { getUserByEmail, GetUserErrors } from "@/utils/user_utils.ts";

export async function load(ctx: AdminRequest) {
  const email = ctx.params.email;
  const userResult = await getUserByEmail(email);
  if (userResult.isErr() && userResult.error === GetUserErrors.UserNotFound) {
    return { view: "missing" as const };
  }
  if (userResult.isErr()) {
    return { view: "error" as const };
  }

  const user = {
    id: userResult.value.id,
    email: userResult.value.email,
    label: userResult.value.label,
  };

  return { view: "form" as const, user };
}
