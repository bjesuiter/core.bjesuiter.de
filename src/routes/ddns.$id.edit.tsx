import { createFileRoute } from "@tanstack/react-router";
import { serve } from "@/src/page.server";
import page from "@/routes/(authenticated)/ddns/[id]/edit.tsx";
export const Route = createFileRoute("/ddns/$id/edit")({
  server: {
    handlers: {
      GET: ({ request, params }) => serve(page, request, params, true),
      POST: ({ request, params }) => serve(page, request, params, true),
    },
  },
});
