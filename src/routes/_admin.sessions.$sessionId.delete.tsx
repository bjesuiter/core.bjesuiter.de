import { handleForm } from "@/src/server/request.server";
import { MessageBlock } from "@/components/subassemblies/MessageBlock.tsx";
import { createFileRoute } from "@tanstack/react-router";
import { documentData } from "@/src/document";
import { load } from "@/src/server/sessions.$sessionId.delete.server";
export const Route = createFileRoute("/_admin/sessions/$sessionId/delete")({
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
    case "current": {
      return (
        <MessageBlock title="Delete Session" backUrl="/sessions">
          <p className="text-red-600 font-semibold">
            Cannot delete your current session. Please use a different session to delete this one,
            or log out instead.
          </p>
        </MessageBlock>
      );
    }
    case "missing": {
      const { params } = data;
      return (
        <MessageBlock title="Delete Session" backUrl="/sessions">
          <p>Session with id {params.sessionId} not found</p>
        </MessageBlock>
      );
    }
    case "deleted": {
      const { params, session } = data;
      return (
        <MessageBlock title="Delete Session" backUrl="/sessions">
          <p>
            Session <span className="font-bold">{params.sessionId}</span> (User ID: {session.userId}
            ) has been successfully deleted.
          </p>
        </MessageBlock>
      );
    }
  }
}
