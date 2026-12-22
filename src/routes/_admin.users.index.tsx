import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { DeleteButton } from "@/components/DeleteButton";
import { Pagination } from "@/components/Pagination";
import { NavButton } from "@/components/NavButton.tsx";
import { Toolbar } from "@/components/Toolbar.tsx";
import { createFileRoute } from "@tanstack/react-router";
import { load } from "@/src/server/users.server";
import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/src/auth";
import { pageNumber } from "@/src/pagination";

import { load as deleteItem } from "@/src/server/users.$email.delete.server";
import { getRequest } from "@tanstack/react-start/server";
import z from "zod/v4";
const remove = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.string().min(1))
  .handler(async ({ context, data }) => {
    const result = await deleteItem({ context, params: { email: data }, request: getRequest() });
    return result instanceof Response ? result.text() : result.message;
  });
const getData = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(pageNumber)
  .handler(({ context, data }) => load(context.user, data));
const options = (page: number) =>
  queryOptions({ queryKey: ["admin", "users", page], queryFn: () => getData({ data: page }) });
export const Route = createFileRoute("/_admin/users/")({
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
  const { users, page, itemsPerPage, canAdd } = data;
  return (
    <div className="flex flex-col gap-4">
      <Toolbar
        title="Platform Users"
        actionsSlotRight={canAdd ? <NavButton href="/users/add">Add User</NavButton> : null}
      />

      <table className="min-w-full border-collapse border border-gray-300 ">
        <thead>
          <tr>
            <th className="border border-gray-300 px-2 py-1 text-left">ID</th>
            <th className="border border-gray-300 px-2 py-1 text-left">Email</th>
            <th className="border border-gray-300 px-2 py-1 text-left">Label</th>
            <th className="border border-gray-300 px-2 py-1 text-left">Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user, idx) => (
            <tr key={user.id ?? idx}>
              <td className="border border-gray-300 px-2 py-1">{user.id}</td>
              <td className="border border-gray-300 px-2 py-1">{user.email}</td>
              <td className="border border-gray-300 px-2 py-1">{user.label}</td>
              <td className="border border-gray-300 px-2 py-2 flex gap-2">
                {user.canEdit && (
                  <NavButton href={`/users/${encodeURIComponent(user.email)}/edit`}>Edit</NavButton>
                )}
                {user.canDelete && (
                  <DeleteButton resource="users" id={user.email} remove={remove} />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination to="/users" page={page} hasNext={users.length >= itemsPerPage} />
    </div>
  );
}
