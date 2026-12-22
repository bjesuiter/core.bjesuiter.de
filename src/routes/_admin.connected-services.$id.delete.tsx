import { handleForm } from "@/src/server/request.server";
import { MessageBlock } from "@/components/subassemblies/MessageBlock.tsx";
import { createFileRoute } from "@tanstack/react-router";
import { documentData } from "@/src/document";
import { load } from "@/src/server/connected-services.$id.delete.server";
export const Route = createFileRoute("/_admin/connected-services/$id/delete")({
  server: {
    handlers: {
      ANY: (event) => handleForm(event, load, ["POST"]),
    },
  },
  loader: ({ serverContext, location }) => documentData(serverContext, location.href),
  component: Page,
});
function Page() {
  const data = Route.useLoaderData();
  switch (data.view) {
    case "missing": {
      const { params } = data;
      return (
        <MessageBlock title="Delete Connected Service" backUrl="/connected-services">
          <p>Connected service with id {params.id} not found</p>
        </MessageBlock>
      );
    }
    case "in-use": {
      const { connectedService, profileCount } = data;
      return (
        <MessageBlock title="Delete Connected Service" backUrl="/connected-services">
          <p>
            Connected service <span className="font-bold">{connectedService.service_label}</span> is
            used by {profileCount} DDNS profile(s). Change or delete them first.
          </p>
        </MessageBlock>
      );
    }
    case "deleted": {
      const { connectedService, params } = data;
      return (
        <MessageBlock title="Delete Connected Service" backUrl="/connected-services">
          <p>
            Connected service <span className="font-bold">{connectedService.service_label}</span>{" "}
            (ID: {params.id}, Type:{" "}
            <span className="font-bold">{connectedService.service_type}</span>) has been
            successfully deleted.
          </p>
        </MessageBlock>
      );
    }
  }
}
