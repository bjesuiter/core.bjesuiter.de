import { createFileRoute } from "@tanstack/react-router";
import { updateProfile } from "@/src/server/ddns.server";
export const Route = createFileRoute("/ddns/$ddnsProfileId")({
  server: {
    handlers: { ANY: ({ request, params }) => updateProfile(request, params.ddnsProfileId) },
  },
});
