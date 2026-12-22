import { createFileRoute } from "@tanstack/react-router";
import { serve } from "@/src/page.server";
import page from "@/routes/(authenticated)/sessions/[sessionId]/delete.tsx";
export const Route = createFileRoute("/sessions/$sessionId/delete")({
  server: {
    handlers: {
      GET: ({ request, params }) => serve(page, request, params, true),
      POST: ({ request, params }) => serve(page, request, params, true),
    },
  },
});
