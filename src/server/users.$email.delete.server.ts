import type { AdminRequest } from "./request.server";

import { isRootEmail } from "@/src/server/users.server";
import { deleteUser, DeleteUserErrors } from "@/utils/user_utils.ts";

const messages = {
  [DeleteUserErrors.UserNotFound]: "Can't delete user, user not found",
  [DeleteUserErrors.UserIsProtected]: "Can't delete user, user is protected",
  [DeleteUserErrors.UserOwnsResources]:
    "Can't delete user, user still owns connected services or DDNS profiles",
};

export async function load({ params: { email }, context }: AdminRequest) {
  if (!isRootEmail(context.user.email)) return new Response("Forbidden", { status: 403 });

  const result = await deleteUser(email);
  return { email, message: result.isErr() ? messages[result.error] : "User deleted" };
}
