import { createFileRoute } from "@tanstack/react-router";
import { serve } from "@/src/page.server";
import page from "@/routes/dev/webawesome.tsx";
export const Route = createFileRoute("/dev/webawesome")({
  server: {
    handlers: {
      GET: ({ request, params }) => serve(page, request, params, false),
      POST: ({ request, params }) => serve(page, request, params, false),
    },
  },
});
