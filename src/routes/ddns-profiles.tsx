import { createFileRoute } from "@tanstack/react-router";
import { serve } from "@/src/page.server";
import page from "@/routes/(authenticated)/ddns-profiles.tsx";
export const Route = createFileRoute("/ddns-profiles")({
  server: {
    handlers: {
      GET: ({ request, params }) => serve(page, request, params, true),
      POST: ({ request, params }) => serve(page, request, params, true),
    },
  },
});
