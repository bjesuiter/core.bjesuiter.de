import { DeleteButton } from "@/components/DeleteButton";
import { NavButton } from "@/components/NavButton.tsx";
import { Toolbar } from "@/components/Toolbar.tsx";
import { createFileRoute } from "@tanstack/react-router";
import { load } from "@/src/server/users.server";
import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/src/auth";

const getData = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(({ context }) => load(context.user));
export const Route = createFileRoute("/_admin/users/")({
  loader: () => getData(),
  component: Page,
});
function Page() {
  const data = Route.useLoaderData();
  const { users } = data;
  return (
    <div className="flex flex-col gap-4">
      <Toolbar
        title="Platform Users"
        actionsSlotRight={<NavButton href="/users/add">Add User</NavButton>}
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
                <DeleteButton action={`/users/${encodeURIComponent(user.email)}/delete`} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
