import { createFileRoute } from "@tanstack/react-router";
import { serve } from "@/src/page.server";
import { handler } from "@/routes/ddns/[ddnsProfileId].ts";
export const Route = createFileRoute("/ddns/$ddnsProfileId")({
  server: {
    handlers: {
      GET: ({ request, params }) => serve(handler, request, params, false),
      POST: ({ request, params }) => serve(handler, request, params, false),
      PUT: ({ request, params }) => serve(handler, request, params, false),
      PATCH: ({ request, params }) => serve(handler, request, params, false),
      DELETE: ({ request, params }) => serve(handler, request, params, false),
      OPTIONS: ({ request, params }) => serve(handler, request, params, false),
    },
  },
});
