import { handleForm } from "@/src/server/request.server";
import { Card } from "@/components/Card.tsx";
import { FormFieldWithLabel } from "@/components/FormFieldWithLabel.tsx";
import { NavButton } from "@/components/NavButton.tsx";
import { MessageBlock } from "@/components/subassemblies/MessageBlock.tsx";
import { Toolbar } from "@/components/Toolbar.tsx";
import { createFileRoute } from "@tanstack/react-router";
import { documentData } from "@/src/document";
import { load } from "@/src/server/connected-services.$id.edit.server";
export const Route = createFileRoute("/_admin/connected-services/$id/edit")({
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
      return (
        <MessageBlock title="Edit Connected Service" backUrl="/connected-services">
          <p>Connected service with id {params.id} not found</p>
        </MessageBlock>
      );
    }
    case "unchanged": {
      return (
        <MessageBlock title="Edit Connected Service" backUrl="/connected-services">
          <p>No changes to make</p>
        </MessageBlock>
      );
    }
    case "renamed": {
      return (
        <MessageBlock title="Edit Connected Service" backUrl="/connected-services">
          <p>Service label updated</p>
        </MessageBlock>
      );
    }
    case "invalid": {
      const { connectedService } = data;
      return (
        <MessageBlock title="Edit Connected Service" backUrl="/connected-services">
          <p>
            No changes where saved: <br></br>The provided API key is invalid for service type{" "}
            <span className="font-bold">{connectedService.service_type}</span>
          </p>
        </MessageBlock>
      );
    }
    case "updated": {
      const { serviceLabel, connectedService } = data;
      return (
        <MessageBlock title="Edit Connected Service" backUrl="/connected-services">
          <p>
            Connected service <span className="font-bold">{serviceLabel}</span> (Type:{" "}
            <span className="font-bold">{connectedService.service_type}</span>) has been
            successfully updated.
          </p>
        </MessageBlock>
      );
    }
    case "form": {
      const { connectedService } = data;
      return (
        <Card className="flex flex-col gap-4 mx-auto w-125">
          <Toolbar
            title="Edit Connected Service"
            actionsSlotLeft={<NavButton href="/connected-services">Back</NavButton>}
          />

          <form method="POST" className="flex flex-col gap-6 max-w-md">
            <FormFieldWithLabel label="Service Type" forId="service_type">
              <input
                type="text"
                id="service_type"
                defaultValue={connectedService.service_type}
                disabled
                className="disabled:bg-gray-100 disabled:cursor-not-allowed"
              />
              <span className="text-sm text-gray-500 pl-1">(service type cannot be changed)</span>
            </FormFieldWithLabel>

            <FormFieldWithLabel label="Service Label" forId="service_label">
              <span className="text-sm text-gray-500 pl-1">
                (a custom label to identify the service for yourself)
              </span>
              <input
                type="text"
                name="service_label"
                id="service_label"
                defaultValue={connectedService.service_label}
                required
              />
            </FormFieldWithLabel>

            <FormFieldWithLabel label="API Key" forId="api_key">
              <input
                type="password"
                autoComplete="new-password"
                name="api_key"
                id="api_key"
                placeholder="Leave empty to keep the current API key"
              />
            </FormFieldWithLabel>

            <button type="submit" className="primary-btn">
              Save Changes
            </button>
          </form>
        </Card>
      );
    }
  }
}
