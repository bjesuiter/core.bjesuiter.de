import { handleForm } from "@/src/server/request.server";
import { MessageBlock } from "@/components/subassemblies/MessageBlock.tsx";
import { createFileRoute } from "@tanstack/react-router";

import { load } from "@/src/server/connected-services.$id.revalidate.server";
import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/src/auth";
import { runForm } from "@/src/server/request.server";
import z from "zod/v4";
import { type ViewData, loadView, viewOptions, QueryView } from "@/src/form";
const read = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.string())
  .handler(({ context, data }) => runForm(load, context, { id: data }));
const options = (target: string) =>
  viewOptions("connected-services", "revalidate", target, () => read({ data: target }));
export const Route = createFileRoute("/_admin/connected-services/$id/revalidate")({
  server: {
    handlers: {
      ANY: (event) => handleForm(event, load),
    },
  },
  remountDeps: ({ params }) => params,
  loader: ({ context, serverContext, params }) =>
    loadView(context.queryClient, options(params.id), serverContext),
  component: Page,
});
function Page() {
  const submitted = Route.useLoaderData();
  const query = options(Route.useParams().id);
  return <QueryView options={query} submitted={submitted} component={View} />;
}
function View({ initial }: { initial: ViewData<typeof read> }) {
  const data = initial;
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
