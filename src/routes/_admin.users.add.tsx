import { handleForm } from "@/src/server/request.server";
import { Card } from "@/components/Card.tsx";
import { FormFieldWithLabel } from "@/components/FormFieldWithLabel.tsx";
import { NavButton } from "@/components/NavButton.tsx";
import { Toolbar } from "@/components/Toolbar.tsx";
import { InitPasswordOption } from "@/components/InitPasswordOption.tsx";
import { createFileRoute } from "@tanstack/react-router";

import { load } from "@/src/server/users.add.server";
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
const resource = "users";
const options = () => viewOptions(resource, "add", "", () => read());
export const Route = createFileRoute("/_admin/users/add")({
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
    case "generated": {
      const { user, generatedPassword } = data;
      return (
        <Card className="flex flex-col gap-4 w-[30rem] mx-auto">
          <Toolbar
            title="Add User"
            actionsSlotLeft={<NavButton href="/users">Back</NavButton>}
            actionsSlotRight={
              <NavButton onClick={reset} href="/users/add">
                Add Another User
              </NavButton>
            }
          />
          <p>User added: {user.email}</p>
          <p>
            Generated password:{" "}
            <code className="font-mono p-2 rounded-md bg-gray-100">
              {String(generatedPassword)}
            </code>
          </p>
        </Card>
      );
    }
    case "created": {
      const { user } = data;
      return (
        <Card className="flex flex-col gap-4 w-[30rem] mx-auto">
          <Toolbar
            title="Add User"
            actionsSlotLeft={<NavButton href="/users">Back</NavButton>}
            actionsSlotRight={
              <NavButton onClick={reset} href="/users/add">
                Add Another User
              </NavButton>
            }
          />
          <p>User added: {user.email}</p>
        </Card>
      );
    }
    case "form": {
      return (
        <Card className="flex flex-col gap-4 mx-auto w-[30rem]">
          <Toolbar title="Add User" actionsSlotLeft={<NavButton href="/users">Back</NavButton>} />
          <form
            onSubmit={onSubmit}
            className="flex flex-col gap-6 max-w-md"
            action="/users/add"
            method="POST"
          >
            {alert}
            <FormFieldWithLabel label="E-Mail" forId="email">
              <input
                type="email"
                name="email"
                id="email"
                placeholder="Email"
                required
                className="border border-gray-300 rounded-md p-2"
              />
            </FormFieldWithLabel>

            <FormFieldWithLabel label="Display Name" forId="label">
              <input
                type="text"
                name="label"
                id="label"
                placeholder="Display Name"
                required
                className="border border-gray-300 rounded-md p-2"
              />
            </FormFieldWithLabel>

            <FormFieldWithLabel label="Password" forId="password">
              <InitPasswordOption />
            </FormFieldWithLabel>

            <button disabled={pending} type="submit" className="primary-btn">
              Add User
            </button>
          </form>
        </Card>
      );
    }
  }
}
