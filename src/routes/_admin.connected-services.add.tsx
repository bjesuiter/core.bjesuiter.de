import { handleForm } from "@/src/server/request.server";
import { Card } from "@/components/Card.tsx";
import { FormFieldWithLabel } from "@/components/FormFieldWithLabel.tsx";
import { NavButton } from "@/components/NavButton.tsx";
import { Toolbar } from "@/components/Toolbar.tsx";
import { createFileRoute } from "@tanstack/react-router";

import { load } from "@/src/server/connected-services.add.server";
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
const resource = "connected-services";
const options = () => viewOptions(resource, "add", "", () => read());
export const Route = createFileRoute("/_admin/connected-services/add")({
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
    case "created": {
      const { serviceType, serviceLabel } = data;
      return (
        <Card className="flex flex-col gap-4 mx-auto w-125">
          <Toolbar
            title="Add Connected Service"
            actionsSlotLeft={<NavButton href="/connected-services">Back</NavButton>}
            actionsSlotRight={
              <NavButton onClick={reset} href="/connected-services/add">
                Add Another Service
              </NavButton>
            }
          />
          <h2>Service added</h2>
          <ul>
            <li>Service Type: {serviceType}</li>
            <li>Service Label: {serviceLabel}</li>
          </ul>
        </Card>
      );
    }
    case "form": {
      return (
        <Card className="flex flex-col gap-4 mx-auto w-125">
          <Toolbar
            title="Add Connected Service"
            actionsSlotLeft={<NavButton href="/connected-services">Back</NavButton>}
          />

          <form
            onSubmit={onSubmit}
            action="/connected-services/add"
            method="POST"
            className="flex flex-col gap-6 max-w-md"
          >
            {alert}
            <FormFieldWithLabel label="Service Type" forId="service_type">
              <select name="service_type" id="service_type" required>
                <option value="cloudflare">Cloudflare</option>
              </select>
            </FormFieldWithLabel>
            <FormFieldWithLabel label="Service Label" forId="service_label">
              <span className="text-sm text-gray-500 pl-1">
                (a custom label to identify the service for yourself)
              </span>
              <input type="text" name="service_label" id="service_label" required />
            </FormFieldWithLabel>

            <FormFieldWithLabel label="API Key" forId="api_key">
              <input type="text" name="api_key" id="api_key" autoComplete="off" required />
            </FormFieldWithLabel>

            <button disabled={pending} type="submit" className="primary-btn">
              Add Service
            </button>
          </form>
        </Card>
      );
    }
  }
}
