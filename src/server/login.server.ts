import { createSession, sessionCookie } from "@/utils/auth.ts";
import { constantTimeEqual, hashSecret } from "@/utils/auth_helpers.ts";
import { getUserByEmail, GetUserErrors } from "@/utils/user_utils.ts";
import z from "zod/v4";

export async function login(req: Request) {
  const form = await req.formData();
  const email = form.get("email")?.toString();
  const password = form.get("password")?.toString();

  const parsedEmail = z.email().toLowerCase().trim().safeParse(email);
  if (!parsedEmail.success) {
    return new Response("Email is required and must be a valid e-mail address", {
      status: 400,
    });
  }

  const parsedPassword = z.string().safeParse(password);
  if (!parsedPassword.success) {
    return new Response("Password is required and must be at least 8 characters long", {
      status: 400,
    });
  }

  const userDbResult = await getUserByEmail(parsedEmail.data);
  if (userDbResult.isErr()) {
    if (userDbResult.error !== GetUserErrors.UserNotFound) throw userDbResult.error.innerError;
    console.error("User [redacted] was not found");
    // CAUTION: Returning 401 here instead of 404 to avoid leaking information about the existence of the user
    return new Response("User or password is incorrect", { status: 401 });
  }
  const user = userDbResult.value;
  const passPlusSalt = parsedPassword.data + user.passwordSalt;
  const reqPasswordHash = await hashSecret(passPlusSalt);
  const dbPasswordHash = user.passwordHash;
  const valid = constantTimeEqual(reqPasswordHash, dbPasswordHash);

  if (!valid) {
    console.error("User [redacted] provided wrong password");
    return new Response("User or password is incorrect", { status: 401 });
  }

  const session = await createSession({ userId: user.id });
  const headers = new Headers({ "Set-Cookie": sessionCookie(session.token) });
  // TODO: allow user to return to the url he was trying to access before the login prompt
  // If not set, redirect to /home
  headers.set("location", "/home");
  return new Response(null, {
    status: 303, // See Other
    headers,
  });
}
