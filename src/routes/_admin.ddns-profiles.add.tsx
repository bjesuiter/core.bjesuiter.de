import { handleForm } from "@/src/server/request.server";
import { Card } from "@/components/Card.tsx";
import { FormFieldWithLabel } from "@/components/FormFieldWithLabel.tsx";
import { NavButton } from "@/components/NavButton.tsx";
import { MessageBlock } from "@/components/subassemblies/MessageBlock.tsx";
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
    case "invalid": {
      const { validation } = data;
      return (
        <Card className="flex flex-col gap-4 mx-auto w-125">
          <Toolbar
            title="Add DDNS Profile"
            actionsSlotLeft={<NavButton href="/ddns-profiles">Back</NavButton>}
          />
          <div className="text-red-600">
            <h3>Validation Error:</h3>
            <pre>{validation}</pre>
          </div>
        </Card>
      );
    }
    case "failed": {
      return (
        <MessageBlock title="DDNS Profile Creation Failed" backUrl="/ddns-profiles">
          <p className="text-red-600">Failed to create DDNS profile.</p>
        </MessageBlock>
      );
    }
    case "created": {
      const { input, profileId, ddnsUsername, ddnsPassword, origin, ipv4Enabled, ipv6Enabled } =
        data;
      return (
        <Card className="flex flex-col gap-4 mx-auto w-125">
          <Toolbar
            title="DDNS Profile Created"
            actionsSlotLeft={<NavButton href="/ddns-profiles">Back to List</NavButton>}
            actionsSlotRight={
              <NavButton onClick={reset} href="/ddns-profiles/add">
                Add Another
              </NavButton>
            }
          />
          <h2 className="text-green-600">Profile Created Successfully!</h2>

          <div className="flex flex-col gap-2">
            <h3 className="font-bold">Profile Details:</h3>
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
      const { connectedServices } = data;
      return (
        <Card className="flex flex-col gap-4 mx-auto w-125">
          <Toolbar
            title="Add DDNS Profile"
            actionsSlotLeft={<NavButton href="/ddns-profiles">Back</NavButton>}
          />

          {connectedServices.length === 0 ? (
            <div className="p-4 bg-yellow-50 border border-yellow-300 rounded">
              <p className="text-yellow-800">
                You need to add a Connected Service (Cloudflare) first!
              </p>
              <NavButton href="/connected-services/add">Add Connected Service</NavButton>
            </div>
          ) : (
            <></>
          )}

          <form
            onSubmit={onSubmit}
            action="/ddns-profiles/add"
            method="POST"
            className="flex flex-col gap-6 max-w-2xl"
          >
            {alert}
            <FormFieldWithLabel label="Profile Name" forId="profile_name">
              <span className="text-sm text-gray-500 pl-1">
                (e.g., "Home Network", "Office DDNS")
              </span>
              <input type="text" name="profile_name" id="profile_name" required />
            </FormFieldWithLabel>

            <FormFieldWithLabel label="Connected Service" forId="connected_service_id">
              <span className="text-sm text-gray-500 pl-1">
                (select which Cloudflare account to use)
              </span>
              <select
                name="connected_service_id"
                id="connected_service_id"
                required
                disabled={connectedServices.length === 0}
              >
                <option value="">-- Select Service --</option>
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
                rows={6}
                required
                spellCheck={false}
                className="font-mono text-sm border border-gray-300 shadow-inner p-2 rounded"
                defaultValue={`[
  {
    "record_name": "home.example.com",
    "zone_id": "abc123..."
  }
]`}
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
                placeholder="Synology DDNS Updater/72806 support@synology.com"
              />
            </FormFieldWithLabel>

            <FormFieldWithLabel label="Enable IPv4 Updates" forId="ipv4_enabled" inline>
              <input type="checkbox" name="ipv4_enabled" id="ipv4_enabled" defaultChecked />
            </FormFieldWithLabel>

            <FormFieldWithLabel label="Enable IPv6 Updates" forId="ipv6_enabled" inline>
              <input type="checkbox" name="ipv6_enabled" id="ipv6_enabled" />
            </FormFieldWithLabel>

            <button
              type="submit"
              className="primary-btn"
              disabled={pending || connectedServices.length === 0}
            >
              Create DDNS Profile
            </button>
          </form>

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
