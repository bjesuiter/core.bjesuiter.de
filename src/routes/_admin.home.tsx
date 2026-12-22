import { createFileRoute } from "@tanstack/react-router";
import { load } from "@/src/server/home.server";
import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/src/auth";

const getData = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(({ context }) => load(context.user));
export const Route = createFileRoute("/_admin/home")({ loader: () => getData(), component: Page });
function Page() {
  const data = Route.useLoaderData();
  const { user, deploymentId } = data;
  return (
    <div className="flex flex-col gap-4">
      <h1>Authenticated Homepage</h1>
      <section>
        <p>Welcome, {user.label}</p>
        <p>User Email: {user.email}</p>
        <p>User ID: {user.id}</p>
      </section>

      <hr className="my-4 border-b border-gray-300" />

      <footer className="text-sm text-gray-500 text-center justify-self-end">
        <p>WORKER_VERSION: {deploymentId}</p>
      </footer>
    </div>
  );
}
