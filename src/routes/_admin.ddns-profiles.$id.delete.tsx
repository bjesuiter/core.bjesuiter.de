import { handleForm } from "@/src/server/request.server";
import { MessageBlock } from "@/components/subassemblies/MessageBlock.tsx";
import { createFileRoute } from "@tanstack/react-router";
import { documentData } from "@/src/document";
import { load } from "@/src/server/ddns-profiles.$id.delete.server";
export const Route = createFileRoute("/_admin/ddns-profiles/$id/delete")({
  server: {
    handlers: {
      ANY: (event) => handleForm(event, load, ["POST"]),
    },
  },
  loader: ({ serverContext, location }) => documentData(serverContext, location.href),
  component: Page,
});
function Page() {
  const data = Route.useLoaderData();
  switch (data.view) {
    case "missing": {
      const { params } = data;
      return (
        <MessageBlock title="Delete DDNS Profile" backUrl="/ddns-profiles">
          <p>DDNS profile with id {params.id} not found or you don't have access to it.</p>
        </MessageBlock>
      );
    }
    case "deleted": {
      const { profile, params } = data;
      return (
        <MessageBlock title="Delete DDNS Profile" backUrl="/ddns-profiles">
          <p className="text-green-600">
            DDNS profile <span className="font-bold">{profile.profileName}</span> (ID: {params.id})
            has been successfully deleted.
          </p>
          <div className="mt-4 p-4 bg-gray-50 border border-gray-300 rounded text-sm">
            <h4 className="font-bold mb-2">Deleted Profile Details:</h4>
            <ul className="list-disc list-inside">
              <li>
                Username: <span className="font-mono">{profile.ddnsUsername}</span>
              </li>
              <li>
                DNS Records:{" "}
                {(profile.dnsRecords as Array<{ record_name: string; zone_id: string }>)
                  ?.map((r) => r.record_name)
                  .join(", ")}
              </li>
            </ul>
          </div>
        </MessageBlock>
      );
    }
  }
}
