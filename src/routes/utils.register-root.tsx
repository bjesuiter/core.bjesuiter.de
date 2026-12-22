import { Card } from "@/components/Card.tsx";
import { Icon } from "@/components/Icon.tsx";
import { createFileRoute } from "@tanstack/react-router";
import { documentData } from "@/src/document";
import { load } from "@/src/server/utils.register-root.server";
export const Route = createFileRoute("/utils/register-root")({
  server: {
    handlers: {
      ANY: async (event) => {
        if (!["GET", "POST", "HEAD"].includes(event.request.method))
          return new Response(null, { status: 405 });
        const data = await load();
        if (data instanceof Response) return data;
        return event.next({ context: { data } });
      },
    },
  },
  loader: ({ serverContext, location }) => documentData(serverContext, location.href),
  component: Page,
});
function Page() {
  const { message } = Route.useLoaderData();
  return (
    <Card className="max-w-md mx-auto my-4">
      <p className="flex items-center gap-2 text-teal-500">
        <Icon className="text-2xl icon-[mdi-light--check]"></Icon> {message}
      </p>
    </Card>
  );
}
