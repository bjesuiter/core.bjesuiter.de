import { handleForm } from "@/src/server/request.server";
import { Card } from "@/components/Card.tsx";
import { FormFieldWithLabel } from "@/components/FormFieldWithLabel.tsx";
import { PasswordInput } from "@/components/PasswordInput.tsx";
import { Toolbar } from "@/components/Toolbar.tsx";
import { createFileRoute } from "@tanstack/react-router";

import { load } from "@/src/server/account.password.server";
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
// A changed password ends sessions, so saving must refresh the session list.
const resource = "sessions";
const options = () => viewOptions(resource, "password", "", () => read());
export const Route = createFileRoute("/_admin/account/password")({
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
  const { data, onSubmit, pending, alert } = useAdminForm(resource, initial, save, "");
  return (
    <Card className="mx-auto w-[30rem]">
      <Toolbar title="Change Password" />
      {data.view === "changed" ? (
        <p role="status">Your password was changed. Your other devices were signed out.</p>
      ) : (
        <form onSubmit={onSubmit} method="post" className="flex flex-col gap-6 max-w-md mt-6">
          {alert}
          {data.error && (
            <p role="alert" className="text-red-600">
              {data.error}
            </p>
          )}
          <FormFieldWithLabel label="Current Password" forId="current_password">
            <PasswordInput id="current_password" inputName="current_password" />
          </FormFieldWithLabel>
          <FormFieldWithLabel label="New Password (at least 8 characters)" forId="new_password">
            <PasswordInput id="new_password" inputName="new_password" autocomplete="new-password" />
          </FormFieldWithLabel>
          <FormFieldWithLabel label="Repeat New Password" forId="repeat_password">
            <PasswordInput
              id="repeat_password"
              inputName="repeat_password"
              autocomplete="new-password"
            />
          </FormFieldWithLabel>
          <button disabled={pending} type="submit" className="primary-btn">
            Change Password
          </button>
        </form>
      )}
    </Card>
  );
}
