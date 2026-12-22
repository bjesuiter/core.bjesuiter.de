import type { AdminRequest } from "./request.server";

import { deleteUser, DeleteUserErrors } from "@/utils/user_utils.ts";

export async function load(ctx: AdminRequest) {
  const email = ctx.params.email;

  const { user } = ctx.context;
  const deleteResult = await deleteUser(email, user.email);

  let message = "User deleted";

  if (deleteResult.isErr()) {
    switch (deleteResult.error) {
      case DeleteUserErrors.UserNotFound:
        message = "Can't delete user, user not found";
        break;
      case DeleteUserErrors.UserIsProtected:
        message = "Can't delete user, user is protected";
        break;
      case DeleteUserErrors.UserIsCurrentUser:
        message = "Can't delete user, user is current user";
        break;
      default:
        message = "Can't delete user, unknown error";
        break;
    }
  }

  return { email, message };
}
