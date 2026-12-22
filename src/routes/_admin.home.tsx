import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { load } from "@/src/server/home.server";
import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/src/auth";

const getData = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(({ context }) => load(context.user));
const options = () => queryOptions({ queryKey: ["admin", "home"], queryFn: () => getData() });
export const Route = createFileRoute("/_admin/home")({
  loader: async ({ context }) => {
    await context.queryClient.fetchQuery(options());
  },
  component: Page,
});
function Page() {
  const { data } = useSuspenseQuery(options());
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
