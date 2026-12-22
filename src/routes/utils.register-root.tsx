import { createFileRoute } from "@tanstack/react-router";
import { serve } from "@/src/page.server";
import page from "@/routes/utils/register-root.tsx";
export const Route = createFileRoute("/utils/register-root")({
  server: {
    handlers: {
      GET: ({ request, params }) => serve(page, request, params, false),
      POST: ({ request, params }) => serve(page, request, params, false),
    },
  },
});
