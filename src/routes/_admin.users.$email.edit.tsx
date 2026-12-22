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

          <form
            method="post"
            action={`/users/edit/${user.email}`}
            className="flex flex-col gap-6 max-w-md mt-6"
          >
            <FormFieldWithLabel label="ID" forId="id">
              <input type="text" name="id" id="id" defaultValue={user.id} disabled />
            </FormFieldWithLabel>
            <FormFieldWithLabel label="E-Mail" forId="email">
              <input type="email" name="email" id="email" defaultValue={user.email} />
            </FormFieldWithLabel>
            <FormFieldWithLabel label="Display Name" forId="label">
              <input type="text" id="label" name="label" defaultValue={user.label} />
            </FormFieldWithLabel>

            {/* <p>TODO: build a password change component</p> */}
            <button type="submit" className="primary-btn">
              Save
            </button>
          </form>
        </Card>
      );
    }
  }
}
