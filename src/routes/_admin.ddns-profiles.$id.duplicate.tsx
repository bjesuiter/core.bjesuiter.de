import { handleForm } from "@/src/server/request.server";
import { Card } from "@/components/Card.tsx";
import { FormFieldWithLabel } from "@/components/FormFieldWithLabel.tsx";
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
    case "invalid": {
      const { validation } = data;
      return (
        <Card className="flex flex-col gap-4 mx-auto w-125">
          <Toolbar
            title="Duplicate DDNS Profile"
            actionsSlotLeft={<NavButton href="/ddns-profiles">Back</NavButton>}
          />
          <div className="text-red-600">
            <h3>Validation Error:</h3>
            <pre>{validation}</pre>
          </div>
        </Card>
      );
    }
    case "conflict": {
      const { input, params } = data;
      return (
        <Card className="flex flex-col gap-4 mx-auto w-125">
          <Toolbar
            title="Duplicate DDNS Profile"
            actionsSlotLeft={<NavButton href="/ddns-profiles">Back</NavButton>}
          />
          <div className="text-red-600">
            <h3>Profile Name Already Exists</h3>
            <p>
              A profile with the name "{input.profile_name}" already exists. Please choose a
              different name.
            </p>
          </div>
          <NavButton onClick={reset} href={`/ddns-profiles/${params.id}/duplicate`}>
            Try Again
          </NavButton>
        </Card>
      );
    }
    case "created": {
      const { input, profileId, ddnsUsername, ddnsPassword, origin, ipv4Enabled, ipv6Enabled } =
        data;
      return (
        <Card className="flex flex-col gap-4 mx-auto w-125">
          <Toolbar
            title="DDNS Profile Duplicated"
            actionsSlotLeft={<NavButton href="/ddns-profiles">Back to List</NavButton>}
            actionsSlotRight={<NavButton href="/ddns-profiles/add">Add Another</NavButton>}
          />
          <h2 className="text-green-600">Profile Duplicated Successfully!</h2>

          <div className="flex flex-col gap-2">
            <h3 className="font-bold">New Profile Details:</h3>
            <ul className="list-disc list-inside">
              <li>Profile Name: {input.profile_name}</li>
              <li>Profile ID: {profileId}</li>
              <li>DNS Records: {input.dns_records.map((r) => r.record_name).join(", ")}</li>
            </ul>
          </div>

          <div className="flex flex-col gap-2 p-4 bg-yellow-50 border border-yellow-300 rounded">
            <h3 className="font-bold text-yellow-800">
              ⚠️ Save these credentials - they won't be shown again!
            </h3>
            <div className="font-mono text-sm">
              <div>
                <strong>Username:</strong> {ddnsUsername}
              </div>
              <div>
                <strong>Password:</strong> {ddnsPassword}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 p-4 bg-blue-50 border border-blue-300 rounded">
            <h3 className="font-bold">DDNS Update Endpoint:</h3>
            <code className="text-sm break-all">
              POST {origin}/ddns/{profileId}?{ipv4Enabled ? "ipv4=<your_ipv4>" : ""}
              {ipv4Enabled && ipv6Enabled ? "&" : ""}
              {ipv6Enabled ? "ipv6=<your_ipv6>" : ""}
            </code>
            <p className="text-sm text-gray-600">Use Basic Auth with the credentials above</p>
          </div>
        </Card>
      );
    }
    case "form": {
      const { sourceProfile, connectedServices } = data;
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
                <strong>Source Profile:</strong> {sourceProfile.profileName}
              </div>
              <div className="text-gray-600 italic mt-2">
                New credentials will be generated for the duplicated profile.
              </div>
            </div>
          </div>

          <form onSubmit={onSubmit} method="POST" className="flex flex-col gap-6 max-w-2xl">
            {alert}
            <FormFieldWithLabel label="Profile Name" forId="profile_name">
              <span className="text-sm text-gray-500 pl-1">
                (e.g., "Home Network", "Office DDNS")
              </span>
              <input
                type="text"
                name="profile_name"
                id="profile_name"
                defaultValue={sourceProfile.profileName + " Copy"}
                required
              />
            </FormFieldWithLabel>

            <FormFieldWithLabel label="Connected Service" forId="connected_service_id">
              <span className="text-sm text-gray-500 pl-1">
                (select which Cloudflare account to use)
              </span>
              <select
                defaultValue={sourceProfile.connectedServiceId}
                name="connected_service_id"
                id="connected_service_id"
                required
              >
                {connectedServices.map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.service_label} ({service.service_type})
                  </option>
                ))}
              </select>
            </FormFieldWithLabel>

            <FormFieldWithLabel label="DNS Records (JSON)" forId="dns_records">
              <span className="text-sm text-gray-500 pl-1">
                Array of objects with "record_name" and "zone_id"
              </span>
              <textarea
                name="dns_records"
                id="dns_records"
                rows={10}
                required
                spellCheck={false}
                className="font-mono text-sm border border-gray-300 shadow-inner p-2 rounded"
                defaultValue={JSON.stringify(sourceProfile.dnsRecords, null, 2)}
              />
            </FormFieldWithLabel>

            <FormFieldWithLabel label="Allowed User Agent (Optional)" forId="allowed_user_agent">
              <span className="text-sm text-gray-500 pl-1">
                (leave empty to allow any user agent)
              </span>
              <input
                type="text"
                name="allowed_user_agent"
                id="allowed_user_agent"
                defaultValue={sourceProfile.allowedUserAgent ?? ""}
                placeholder="Synology DDNS Updater/72806 support@synology.com"
              />
            </FormFieldWithLabel>

            <button disabled={pending} type="submit" className="primary-btn">
              Create Duplicate Profile
            </button>
          </form>
        </Card>
      );
    }
  }
}
