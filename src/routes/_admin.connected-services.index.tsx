import { DeleteButton } from "@/components/DeleteButton";
import { NavButton } from "@/components/NavButton.tsx";
import { Toolbar } from "@/components/Toolbar.tsx";
import { createFileRoute } from "@tanstack/react-router";
import { load } from "@/src/server/connected-services.server";
import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/src/auth";
import { pageNumber } from "@/src/pagination";
const getData = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(pageNumber)
  .handler(({ context, data }) => load(context.user, data));
export const Route = createFileRoute("/_admin/connected-services/")({
  validateSearch: (search) => ({
    page: search.page === undefined ? undefined : pageNumber(search.page),
  }),
  loaderDeps: ({ search }) => ({ page: search.page ?? 0 }),
  loader: ({ deps }) => getData({ data: deps.page }),
  component: Page,
});
function Page() {
  const data = Route.useLoaderData();
  const { services } = data;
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
                <DeleteButton action={`/connected-services/${service.id}/delete`} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
