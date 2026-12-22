import { createFileRoute } from "@tanstack/react-router";
import { serve } from "@/src/page.server";
import page from "@/routes/(authenticated)/ddns/add.tsx";
export const Route = createFileRoute("/ddns/add")({
  server: {
    handlers: {
      GET: ({ request, params }) => serve(page, request, params, true),
      POST: ({ request, params }) => serve(page, request, params, true),
    },
  },
});
