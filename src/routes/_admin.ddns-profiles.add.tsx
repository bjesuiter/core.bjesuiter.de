import { handleForm } from "@/src/server/request.server";
import { Card } from "@/components/Card.tsx";
import { DdnsProfileCreated } from "@/components/ddns/DdnsProfileCreated.tsx";
import { DdnsProfileForm } from "@/components/ddns/DdnsProfileForm.tsx";
import { NavButton } from "@/components/NavButton.tsx";
import { Toolbar } from "@/components/Toolbar.tsx";
import { createFileRoute } from "@tanstack/react-router";

import { load } from "@/src/server/ddns-profiles.add.server";
import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/src/auth";
import { runForm } from "@/src/server/request.server";
import z from "zod/v4";
import { type ViewData, loadView, viewOptions, QueryView, useAdminForm } from "@/src/form";
const read = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(({ context }) => runForm(load, context, {}));
const save = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.instanceof(FormData))
  .handler(({ context, data }) => runForm(load, context, {}, data));
const resource = "ddns-profiles";
const options = () => viewOptions(resource, "add", "", () => read());
export const Route = createFileRoute("/_admin/ddns-profiles/add")({
  server: {
    handlers: {
      ANY: (event) => handleForm(event, load),
    },
  },
  loader: ({ context, serverContext }) => loadView(context.queryClient, options(), serverContext),
  component: Page,
});
function Page() {
  const submitted = Route.useLoaderData();
  const query = options();
  return <QueryView options={query} submitted={submitted} component={View} />;
}
function View({ initial }: { initial: ViewData<typeof read> }) {
  const { data, onSubmit, pending, alert, reset } = useAdminForm(resource, initial, save, "");
  switch (data.view) {
    case "created":
      return <DdnsProfileCreated title="DDNS Profile Created" profile={data} reset={reset} />;
    case "form": {
      return (
        <Card className="flex flex-col gap-4 mx-auto w-125">
          <Toolbar
            title="Add DDNS Profile"
            actionsSlotLeft={<NavButton href="/ddns-profiles">Back</NavButton>}
          />

          {data.connectedServices.length === 0 ? (
            <div className="p-4 bg-yellow-50 border border-yellow-300 rounded">
              <p className="text-yellow-800">
                You need to add a Connected Service (Cloudflare) first!
              </p>
              <NavButton href="/connected-services/add">Add Connected Service</NavButton>
            </div>
          ) : (
            <></>
          )}

          <DdnsProfileForm
            values={data.values}
            error={data.error}
            connectedServices={data.connectedServices}
            submitLabel="Create DDNS Profile"
            pending={pending}
            alert={alert}
            onSubmit={onSubmit}
          />

          <div className="p-4 bg-gray-50 border border-gray-300 rounded text-sm">
            <h4 className="font-bold mb-2">ℹ️ How it works:</h4>
            <ol className="list-decimal list-inside space-y-1">
              <li>Create a profile with DNS records you want to update</li>
              <li>Unique username/password will be auto-generated</li>
              <li>Use the endpoint with Basic Auth to update all records at once</li>
              <li>All records in the profile will be updated to the same IP</li>
            </ol>
          </div>
        </Card>
      );
    }
  }
}
