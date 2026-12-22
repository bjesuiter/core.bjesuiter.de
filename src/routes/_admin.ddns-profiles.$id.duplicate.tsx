import { handleForm } from "@/src/server/request.server";
import { Card } from "@/components/Card.tsx";
import { DdnsProfileCreated } from "@/components/ddns/DdnsProfileCreated.tsx";
import { DdnsProfileForm } from "@/components/ddns/DdnsProfileForm.tsx";
import { NavButton } from "@/components/NavButton.tsx";
import { MessageBlock } from "@/components/subassemblies/MessageBlock.tsx";
import { Toolbar } from "@/components/Toolbar.tsx";
import { createFileRoute } from "@tanstack/react-router";

import { load } from "@/src/server/ddns-profiles.$id.duplicate.server";
import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/src/auth";
import { runForm } from "@/src/server/request.server";
import z from "zod/v4";
import { type ViewData, loadView, viewOptions, QueryView, useAdminForm } from "@/src/form";
const read = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.string())
  .handler(({ context, data }) => runForm(load, context, { id: data }));
const save = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.instanceof(FormData))
  .handler(({ context, data }) =>
    runForm(load, context, { id: z.string().parse(data.get("_target")) }, data),
  );
const resource = "ddns-profiles";
const options = (target: string) =>
  viewOptions(resource, "duplicate", target, () => read({ data: target }));
export const Route = createFileRoute("/_admin/ddns-profiles/$id/duplicate")({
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
  const { data, onSubmit, pending, alert, reset } = useAdminForm(
    resource,
    initial,
    save,
    Route.useParams().id,
  );
  switch (data.view) {
    case "missing": {
      const { params } = data;
      return (
        <MessageBlock title="Duplicate DDNS Profile" backUrl="/ddns-profiles">
          <p>DDNS profile with id {params.id} not found or you don't have access to it.</p>
        </MessageBlock>
      );
    }
    case "created":
      return <DdnsProfileCreated title="DDNS Profile Duplicated" profile={data} reset={reset} />;
    case "form": {
      return (
        <Card className="flex flex-col gap-4 mx-auto w-125">
          <Toolbar
            title="Duplicate DDNS Profile"
            actionsSlotLeft={<NavButton href="/ddns-profiles">Back</NavButton>}
          />

          <div className="p-4 bg-blue-50 border border-blue-300 rounded">
            <h4 className="font-bold mb-2">ℹ️ Duplicating Profile:</h4>
            <div className="text-sm">
              <div>
                <strong>Source Profile:</strong> {data.sourceName}
              </div>
              <div className="text-gray-600 italic mt-2">
                New credentials will be generated for the duplicated profile.
              </div>
            </div>
          </div>

          <DdnsProfileForm
            values={data.values}
            error={data.error}
            connectedServices={data.connectedServices}
            submitLabel="Create Duplicate Profile"
            pending={pending}
            alert={alert}
            onSubmit={onSubmit}
          />
        </Card>
      );
    }
  }
}
