import { NavButton } from "@/components/NavButton.tsx";
import { Toolbar } from "@/components/Toolbar.tsx";
import { db } from "@/lib/db/index.ts";
import { DDNSProfilesTable } from "@/lib/db/schemas/ddns_profiles.table.ts";
import { ConnectedServicesTable } from "@/lib/db/schemas/connected_services.table.ts";
import { define } from "@/lib/page.ts";
import { desc, eq } from "drizzle-orm";
import { format } from "date-fns";

const itemsPerPage = 100;

export default define.page(async (ctx) => {
  const page = parseInt(ctx.url.searchParams.get("page") ?? "0");

  const authResult = await ctx.state.authPromise;
  if (authResult.type === "response") {
    return authResult.response;
  }
  const { user } = authResult;

  const loadProfiles = () =>
    db.select({
      id: DDNSProfilesTable.id,
      profileName: DDNSProfilesTable.profileName,
      dnsRecords: DDNSProfilesTable.dnsRecords,
      ddnsUsername: DDNSProfilesTable.ddnsUsername,
      connectedServiceId: DDNSProfilesTable.connectedServiceId,
      serviceLabel: ConnectedServicesTable.service_label,
      lastUsed: DDNSProfilesTable.lastUsedAt,
      createdAt: DDNSProfilesTable.createdAt,
      updatedAt: DDNSProfilesTable.updatedAt,
    })
      .from(DDNSProfilesTable)
      .leftJoin(
        ConnectedServicesTable,
        eq(DDNSProfilesTable.connectedServiceId, ConnectedServicesTable.id),
      )
      .where(eq(DDNSProfilesTable.ownedBy, user.id))
      .orderBy(desc(DDNSProfilesTable.createdAt))
      .limit(itemsPerPage)
      .offset(page * itemsPerPage);
  const profiles = await loadProfiles().catch((error) => {
    console.error("Failed to fetch DDNS profiles:", error);
    return [];
  });

  return (
    <div className="flex flex-col gap-4">
      <Toolbar
        title="DDNS Profiles"
        actionsSlotRight={
          <NavButton href="/ddns-profiles/add">Add Profile</NavButton>
        }
      />

      <p>
        Manage your Dynamic DNS profiles. Each profile updates multiple DNS
        records with a single request.
      </p>

      <table className="min-w-full border-collapse border border-gray-300">
        <thead>
          <tr>
            <th className="border border-gray-300 px-2 py-1 text-left">
              Profile Name
            </th>
            <th className="border border-gray-300 px-2 py-1 text-left">
              DNS Records
            </th>
            <th className="border border-gray-300 px-2 py-1 text-left">
              Username
            </th>
            <th className="border border-gray-300 px-2 py-1 text-left">
              Connected Service
            </th>
            <th className="border border-gray-300 px-2 py-1 text-left">
              Created At
            </th>
            <th className="border border-gray-300 px-2 py-1 text-left">
              Updated At
            </th>
            <th className="border border-gray-300 px-2 py-1 text-left">
              Last Used
            </th>
            <th className="border border-gray-300 px-2 py-1 text-left">Actions</th>
          </tr>
        </thead>
        <tbody>
          {profiles.map((profile) => (
            <tr key={profile.id}>
              <td className="border border-gray-300 px-2 py-1">
                {profile.profileName}
              </td>
              <td className="border border-gray-300 px-2 py-1">
                <ul className="list-inside text-sm">
                  {(profile.dnsRecords as Array<
                    { record_name: string; zone_id: string }
                  >)?.map((record) => (
                    <li key={record.record_name}>{record.record_name}</li>
                  ))}
                </ul>
              </td>
              <td className="border border-gray-300 px-2 py-1 font-mono text-sm">
                {profile.ddnsUsername}
              </td>
              <td className="border border-gray-300 px-2 py-1">
                {profile.serviceLabel}
              </td>
              <td className="border border-gray-300 px-2 py-1 font-mono text-sm">
                {format(profile.createdAt, "yyyy-MM-dd HH:mm")}
              </td>
              <td className="border border-gray-300 px-2 py-1 font-mono text-sm">
                {format(profile.updatedAt, "yyyy-MM-dd HH:mm")}
              </td>
              <td className="border border-gray-300 px-2 py-1 font-mono text-sm">
                {profile.lastUsed
                  ? format(profile.lastUsed, "yyyy-MM-dd HH:mm")
                  : <span className="italic text-gray-500">never used</span>}
              </td>
              <td className="px-2 py-2 flex gap-2 flex-wrap">
                <NavButton href={`/ddns-profiles/${profile.id}/edit`}>
                  Edit
                </NavButton>
                <NavButton href={`/ddns-profiles/${profile.id}/duplicate`}>
                  Duplicate
                </NavButton>
                <NavButton href={`/ddns-profiles/${profile.id}/delete`}>
                  Delete
                </NavButton>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {profiles.length === 0 && (
        <p className="text-gray-500 italic">
          No DDNS profiles yet. Create one to get started!
        </p>
      )}
    </div>
  );
});
