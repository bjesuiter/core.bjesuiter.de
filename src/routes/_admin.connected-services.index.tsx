import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { DeleteButton } from "@/components/DeleteButton";
import { Pagination } from "@/components/Pagination";
import { NavButton } from "@/components/NavButton.tsx";
import { Toolbar } from "@/components/Toolbar.tsx";
import { createFileRoute } from "@tanstack/react-router";
import { load } from "@/src/server/connected-services.server";
import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/src/auth";
import { pageNumber } from "@/src/pagination";
import { load as deleteItem } from "@/src/server/connected-services.$id.delete.server";
import { getRequest } from "@tanstack/react-start/server";
import z from "zod/v4";
const remove = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.string().min(1))
  .handler(async ({ context, data }) => {
    const result = await deleteItem({ context, params: { id: data }, request: getRequest() });
    if (result.view === "in-use")
      return `Used by ${result.profileCount} DDNS profile(s). Change or delete them first.`;
    return result.view === "deleted" ? "Deleted" : "Not found";
  });
const getData = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(pageNumber)
  .handler(({ context, data }) => load(context.user, data));
const options = (page: number) =>
  queryOptions({
    queryKey: ["admin", "connected-services", page],
    queryFn: () => getData({ data: page }),
  });
export const Route = createFileRoute("/_admin/connected-services/")({
  validateSearch: (search) => ({
    page: search.page === undefined ? undefined : pageNumber(search.page),
  }),
  loaderDeps: ({ search }) => ({ page: search.page ?? 0 }),
  loader: async ({ context, deps }) => {
    await context.queryClient.fetchQuery(options(deps.page));
  },
  component: Page,
});
function Page() {
  const { data } = useSuspenseQuery(options(Route.useLoaderDeps().page));
  const { services, page, itemsPerPage } = data;
  return (
    <>
      <Toolbar
        title="Connected Services"
        actionsSlotRight={<NavButton href="/connected-services/add">Add Service</NavButton>}
      />
      <p>Here you can manage the services that you have connected to core.bjesuiter.</p>
      <table className="min-w-full border border-gray-300 mt-4">
        <thead>
          <tr>
            <th className="px-4 py-2 border-b text-left">ID</th>
            <th className="px-4 py-2 border-b text-left">Service Type</th>
            <th className="px-4 py-2 border-b text-left">Service Label</th>
            <th className="px-4 py-2 border-b text-left">Created At</th>
            <th className="px-4 py-2 border-b text-left">Actions</th>
          </tr>
        </thead>
        <tbody>
          {services.map((service) => (
            <tr key={service.id}>
              <td className="px-4 py-2 border-b">{service.id}</td>
              <td className="px-4 py-2 border-b">{service.service_type}</td>
              <td className="px-4 py-2 border-b">{service.service_label}</td>
              <td className="px-4 py-2 border-b">{service.created_at.toISOString()}</td>
              <td className="px-4 py-2 border-b flex gap-2 flex-wrap">
                <NavButton href={`/connected-services/${service.id}/edit`}>Edit</NavButton>
                <NavButton href={`/connected-services/${service.id}/revalidate`}>
                  Revalidate
                </NavButton>
                <DeleteButton resource="connected-services" id={service.id} remove={remove} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination to="/connected-services" page={page} hasNext={services.length >= itemsPerPage} />
    </>
  );
}
