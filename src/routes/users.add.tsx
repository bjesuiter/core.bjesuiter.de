import { createFileRoute } from "@tanstack/react-router";
import { serve } from "@/src/page.server";
import page from "@/routes/(authenticated)/users/add.tsx";
export const Route = createFileRoute("/users/add")({
  server: {
    handlers: {
      GET: ({ request, params }) => serve(page, request, params, true),
      POST: ({ request, params }) => serve(page, request, params, true),
    },
  },
});
