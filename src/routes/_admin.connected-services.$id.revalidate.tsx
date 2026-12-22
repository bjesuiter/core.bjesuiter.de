import { handleForm } from "@/src/server/request.server";
import { MessageBlock } from "@/components/subassemblies/MessageBlock.tsx";
import { createFileRoute } from "@tanstack/react-router";
import { documentData } from "@/src/document";
import { load } from "@/src/server/connected-services.$id.revalidate.server";
export const Route = createFileRoute("/_admin/connected-services/$id/revalidate")({
  server: {
    handlers: {
      ANY: (event) => handleForm(event, load),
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
      return <p>Connected service with id {params.id} not found</p>;
    }
    case "invalid": {
      const { connectedService, params } = data;
      return (
        <MessageBlock title="Revalidate Connected Service" backUrl="/connected-services">
          <p>
            Token of type <span className="font-bold">{connectedService.service_type}</span> stored
            for ID {params.id} is invalid
          </p>
        </MessageBlock>
      );
    }
    case "valid": {
      const { connectedService, params } = data;
      return (
        <MessageBlock title="Revalidate Connected Service" backUrl="/connected-services">
          <p>
            Token of type <span className="font-bold">{connectedService.service_type}</span> stored
            for ID {params.id} <span className="font-bold">is valid</span>
          </p>
        </MessageBlock>
      );
    }
    case "unsupported": {
      const { params, connectedService } = data;
      return (
        <MessageBlock title="Revalidate Connected Service" backUrl="/connected-services">
          <p>
            Connected service with id {params.id} has unknown service type{" "}
            {connectedService.service_type} and can therefore not be revalidated
          </p>
        </MessageBlock>
      );
    }
  }
}
