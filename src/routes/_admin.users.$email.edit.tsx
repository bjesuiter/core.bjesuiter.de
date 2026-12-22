import { handleForm } from "@/src/server/request.server";
import { Card } from "@/components/Card.tsx";
import { FormFieldWithLabel } from "@/components/FormFieldWithLabel.tsx";
import { NavButton } from "@/components/NavButton.tsx";
import { Toolbar } from "@/components/Toolbar.tsx";
import { createFileRoute } from "@tanstack/react-router";

import { load } from "@/src/server/users.$email.edit.server";
import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/src/auth";
import { runForm } from "@/src/server/request.server";
import z from "zod/v4";
import { type ViewData, loadView, viewOptions, QueryView, useAdminForm } from "@/src/form";
const read = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.string())
  .handler(({ context, data }) => runForm(load, context, { email: data }));
const save = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.instanceof(FormData))
  .handler(({ context, data }) =>
    runForm(load, context, { email: z.string().parse(data.get("_target")) }, data),
  );
const resource = "users";
const options = (target: string) =>
  viewOptions(resource, "edit", target, () => read({ data: target }));
export const Route = createFileRoute("/_admin/users/$email/edit")({
  server: {
    handlers: {
      ANY: (event) => handleForm(event, load),
    },
  },
  remountDeps: ({ params }) => params,
  loader: ({ context, serverContext, params }) =>
    loadView(context.queryClient, options(params.email), serverContext),
  component: Page,
});
function Page() {
  const submitted = Route.useLoaderData();
  const query = options(Route.useParams().email);
  return <QueryView options={query} submitted={submitted} component={View} />;
}
function View({ initial }: { initial: ViewData<typeof read> }) {
  const { data, onSubmit, pending, alert } = useAdminForm(
    resource,
    initial,
    save,
    Route.useParams().email,
  );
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

          <form onSubmit={onSubmit} method="post" className="flex flex-col gap-6 max-w-md mt-6">
            {alert}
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
            <button disabled={pending} type="submit" className="primary-btn">
              Save
            </button>
          </form>
        </Card>
      );
    }
  }
}
