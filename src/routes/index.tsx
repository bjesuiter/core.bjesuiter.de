import { createFileRoute } from "@tanstack/react-router";
import { isRequestAuthenticated } from "@/utils/auth";
import { redirectToHome, redirectToLogin } from "@/utils/routing";
export const Route = createFileRoute("/")({
  server: {
    handlers: {
      ANY: async ({ request }) =>
        (await isRequestAuthenticated(request)).isOk() ? redirectToHome() : redirectToLogin(),
    },
  },
});
