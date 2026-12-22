import { createFileRoute } from "@tanstack/react-router";
import { authenticate } from "@/src/server/session.server";
import { redirectToHome, redirectToLogin } from "@/utils/routing";
export const Route = createFileRoute("/")({
  server: {
    handlers: {
      ANY: async ({ request }) =>
        (await authenticate(request)).isOk() ? redirectToHome() : redirectToLogin(),
    },
  },
});
