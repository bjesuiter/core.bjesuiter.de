import { handleForm } from "@/src/server/request.server";
import { Card } from "@/components/Card.tsx";
import { FormFieldWithLabel } from "@/components/FormFieldWithLabel.tsx";
import { NavButton } from "@/components/NavButton.tsx";
import { Toolbar } from "@/components/Toolbar.tsx";
import { createFileRoute } from "@tanstack/react-router";
import { documentData } from "@/src/document";
import { load } from "@/src/server/users.$email.edit.server";
export const Route = createFileRoute("/_admin/users/$email/edit")({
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
      return <p>User not found!</p>;
    }
    case "error": {
      return <p>Unknown error!</p>;
    }
    case "form": {
      const { user } = data;
      return (
        <Card className="mx-auto w-[30rem]">
          <Toolbar
            title={`Edit User ${user.email}`}
            titleSlot={<h1 className="flex gap-2 items-center">Edit User</h1>}
            actionsSlotLeft={<NavButton href="/users">Back</NavButton>}
            actionsSlotRight={
              <span className="text-base rounded-md px-2 py-1 border border-teal-700 font-normal text-teal-700">
                {user.label}
              </span>
            }
          />

          <form method="post" className="flex flex-col gap-6 max-w-md mt-6">
            {data.error && (
              <p role="alert" className="text-red-600">
                {data.error}
              </p>
            )}
            <FormFieldWithLabel label="ID" forId="id">
              <input type="text" name="id" id="id" defaultValue={user.id} readOnly />
            </FormFieldWithLabel>
            <FormFieldWithLabel label="E-Mail" forId="email">
              <input
                type="email"
                name="email"
                id="email"
                defaultValue={user.email}
                required
                readOnly={data.isRoot}
              />
            </FormFieldWithLabel>
            <FormFieldWithLabel label="Display Name" forId="label">
              <input type="text" id="label" name="label" defaultValue={user.label} required />
            </FormFieldWithLabel>
            <button type="submit" className="primary-btn">
              Save
            </button>
          </form>
        </Card>
      );
    }
  }
}
