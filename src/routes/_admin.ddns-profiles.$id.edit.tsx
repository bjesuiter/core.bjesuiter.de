import { handleForm } from "@/src/server/request.server";
import { Card } from "@/components/Card.tsx";
import { ddnsEndpoint, DdnsProfileForm } from "@/components/ddns/DdnsProfileForm.tsx";
import { NavButton } from "@/components/NavButton.tsx";
import { MessageBlock } from "@/components/subassemblies/MessageBlock.tsx";
import { Toolbar } from "@/components/Toolbar.tsx";
import { createFileRoute } from "@tanstack/react-router";

import { load } from "@/src/server/ddns-profiles.$id.edit.server";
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
  viewOptions(resource, "edit", target, () => read({ data: target }));
export const Route = createFileRoute("/_admin/ddns-profiles/$id/edit")({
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
  const { data, onSubmit, pending, alert } = useAdminForm(
    resource,
    initial,
    save,
    Route.useParams().id,
  );
  switch (data.view) {
    case "missing": {
      const { params } = data;
      return (
        <MessageBlock title="Edit DDNS Profile" backUrl="/ddns-profiles">
          <p>DDNS profile with id {params.id} not found or you don't have access to it.</p>
        </MessageBlock>
      );
    }
    case "updated": {
      const { input } = data;
      return (
        <MessageBlock title="DDNS Profile Updated" backUrl="/ddns-profiles">
          <p className="text-green-600">
            DDNS profile <span className="font-bold">{input.profile_name}</span> has been
            successfully updated.
          </p>
          <div className="mt-4 p-4 bg-blue-50 border border-blue-300 rounded">
            <h4 className="font-bold mb-2">Updated DNS Records:</h4>
            <ul className="list-disc list-inside">
              {input.dns_records.map((record) => (
                <li key={record.record_name}>{record.record_name}</li>
              ))}
            </ul>
          </div>
        </MessageBlock>
      );
    }
    case "form": {
      const { profile, origin } = data;
      return (
        <Card className="flex flex-col gap-4 mx-auto w-125">
          <Toolbar
            title="Edit DDNS Profile"
            actionsSlotLeft={<NavButton href="/ddns-profiles">Back</NavButton>}
          />

          <div className="p-4 bg-gray-50 border border-gray-300 rounded">
            <h4 className="font-bold mb-2">Profile Information:</h4>
            <div className="text-sm space-y-1">
              <div>
                <strong>Profile ID:</strong> <span className="font-mono">{profile.id}</span>
              </div>
              <div>
                <strong>Username:</strong> <span className="font-mono">{profile.ddnsUsername}</span>
              </div>
              <div className="text-gray-600 italic">
                Note: Credentials cannot be changed. Duplicate the profile if needed and delete the
                old one.
              </div>
            </div>
          </div>

          <DdnsProfileForm
            values={data.values}
            error={data.error}
            connectedServices={data.connectedServices}
            submitLabel="Save Changes"
            pending={pending}
            alert={alert}
            onSubmit={onSubmit}
          />

          <div className="p-4 bg-blue-50 border border-blue-300 rounded text-sm">
            <h4 className="font-bold mb-2">ℹ️ Current DDNS Endpoint:</h4>
            <code className="text-sm break-all">
              POST {ddnsEndpoint(origin, profile.id, profile.ipv4Enabled, profile.ipv6Enabled)}
            </code>
            <p className="text-gray-600 mt-2">
              Use Basic Auth with username:{" "}
              <span className="font-mono">{profile.ddnsUsername}</span>
            </p>
          </div>
        </Card>
      );
    }
  }
}
