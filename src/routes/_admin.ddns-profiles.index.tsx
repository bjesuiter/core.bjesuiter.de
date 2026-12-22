import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { DeleteButton } from "@/components/DeleteButton";
import { Pagination } from "@/components/Pagination";
import { NavButton } from "@/components/NavButton.tsx";
import { Toolbar } from "@/components/Toolbar.tsx";

import { createFileRoute } from "@tanstack/react-router";
import { load } from "@/src/server/ddns-profiles.server";
import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/src/auth";
import { pageNumber } from "@/src/pagination";
import { load as deleteItem } from "@/src/server/ddns-profiles.$id.delete.server";
import { getRequest } from "@tanstack/react-start/server";
import z from "zod/v4";
const remove = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.string().min(1))
  .handler(async ({ context, data }) => {
    const result = await deleteItem({ context, params: { id: data }, request: getRequest() });
    return result.view === "deleted" ? "Deleted" : "Not found";
  });
const getData = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(pageNumber)
  .handler(({ context, data }) => load(context.user, data));
const options = (page: number) =>
  queryOptions({
    queryKey: ["admin", "ddns-profiles", page],
    queryFn: () => getData({ data: page }),
  });
export const Route = createFileRoute("/_admin/ddns-profiles/")({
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
  const { profiles, page, itemsPerPage } = data;
  return (
    <div className="flex flex-col gap-4">
      <Toolbar
        title="DDNS Profiles"
        actionsSlotRight={<NavButton href="/ddns-profiles/add">Add Profile</NavButton>}
      />

      <p>
        Manage your Dynamic DNS profiles. Each profile updates multiple DNS records with a single
        request.
      </p>

      <table className="min-w-full border-collapse border border-gray-300">
        <thead>
          <tr>
            <th className="border border-gray-300 px-2 py-1 text-left">Profile Name</th>
            <th className="border border-gray-300 px-2 py-1 text-left">DNS Records</th>
            <th className="border border-gray-300 px-2 py-1 text-left">Username</th>
            <th className="border border-gray-300 px-2 py-1 text-left">Connected Service</th>
            <th className="border border-gray-300 px-2 py-1 text-left">Created At</th>
            <th className="border border-gray-300 px-2 py-1 text-left">Updated At</th>
            <th className="border border-gray-300 px-2 py-1 text-left">Last Used</th>
            <th className="border border-gray-300 px-2 py-1 text-left">Actions</th>
          </tr>
        </thead>
        <tbody>
          {profiles.map((profile) => (
            <tr key={profile.id}>
              <td className="border border-gray-300 px-2 py-1">{profile.profileName}</td>
              <td className="border border-gray-300 px-2 py-1">
                <ul className="list-inside text-sm">
                  {(profile.dnsRecords as Array<{ record_name: string; zone_id: string }>)?.map(
                    (record) => (
                      <li key={record.record_name}>{record.record_name}</li>
                    ),
                  )}
                </ul>
              </td>
              <td className="border border-gray-300 px-2 py-1 font-mono text-sm">
                {profile.ddnsUsername}
              </td>
              <td className="border border-gray-300 px-2 py-1">{profile.serviceLabel}</td>
              <td className="border border-gray-300 px-2 py-1 font-mono text-sm">
                {profile.createdAt}
              </td>
              <td className="border border-gray-300 px-2 py-1 font-mono text-sm">
                {profile.updatedAt}
              </td>
              <td className="border border-gray-300 px-2 py-1 font-mono text-sm">
                {profile.lastUsed ? (
                  profile.lastUsed
                ) : (
                  <span className="italic text-gray-500">never used</span>
                )}
              </td>
              <td className="px-2 py-2 flex gap-2 flex-wrap">
                <NavButton href={`/ddns-profiles/${profile.id}/edit`}>Edit</NavButton>
                <NavButton href={`/ddns-profiles/${profile.id}/duplicate`}>Duplicate</NavButton>
                <DeleteButton resource="ddns-profiles" id={profile.id} remove={remove} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination to="/ddns-profiles" page={page} hasNext={profiles.length >= itemsPerPage} />

      {profiles.length === 0 && (
        <p className="text-gray-500 italic">No DDNS profiles yet. Create one to get started!</p>
      )}
    </div>
  );
}
