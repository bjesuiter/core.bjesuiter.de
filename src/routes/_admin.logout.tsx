import { createFileRoute } from "@tanstack/react-router";
import { deleteSession } from "@/utils/auth";
import { redirectToLogin } from "@/utils/routing";
export const Route = createFileRoute("/_admin/logout")({
  server: {
    handlers: {
      ANY: async ({ request, context }) => {
        if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405 });
        await deleteSession(context.session.id);
        return redirectToLogin();
      },
    },
  },
});
