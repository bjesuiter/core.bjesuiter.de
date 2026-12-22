import type { AdminRequest } from "./request.server";
import { isRootEmail } from "./users.server";

import { generateStrongPassword, registerUser, RegisterUserErrors } from "@/utils/user_utils.ts";

export async function load(ctx: AdminRequest) {
  if (!isRootEmail(ctx.context.user.email)) return new Response("Forbidden", { status: 403 });

  // HANDLE POST REQUEST, IF ANY
  if (ctx.request.method === "POST") {
    const formData = await ctx.request.formData();

    const initPasswordOption = formData.get("init_password_option");
    if (!initPasswordOption) {
      return new Response(
        "init_password_option is required: valid values: generate_password, custom_password",
        {
          status: 400,
        },
      );
    }

    const password =
      initPasswordOption === "generate_password"
        ? generateStrongPassword()
        : formData.get("password");

    const email = formData.get("email");
    const label = formData.get("label");

    //NOTE: registerUser() will validate the input thoroughly, so we can skip the validation here
    const result = await registerUser(email, label, password);

    return result.match(
      (user) => {
        const generatedPassword = initPasswordOption === "generate_password" ? password : undefined;

        if (initPasswordOption === "generate_password" && generatedPassword) {
          return {
            view: "generated" as const,
            user: { email: user.email },
            generatedPassword: String(generatedPassword),
          };
        } else {
          return { view: "created" as const, user: { email: user.email } };
        }
      },
      (error) => {
        // TODO: @bjesuiter: add these errors to rendering
        switch (error) {
          case RegisterUserErrors.EmailInvalid:
            return new Response("E-Mail is required and must be a valid e-mail address", {
              status: 400,
            });
          case RegisterUserErrors.LabelInvalid:
            return new Response("Display Name is required and must be a non-empty string", {
              status: 400,
            });
          case RegisterUserErrors.PasswordTooShort:
            return new Response("Password is required and must be at least 8 characters long", {
              status: 400,
            });
          case RegisterUserErrors.UserAlreadyExists:
            return new Response("User already exists", {
              status: 400,
            });
          default:
            return new Response("An unknown error occurred", {
              status: 400,
            });
        }
      },
    );
  }

  return { view: "form" as const };
}
