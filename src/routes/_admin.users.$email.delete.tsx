import { handleForm } from "@/src/server/request.server";
import { NavButton } from "@/components/NavButton.tsx";
import { Card } from "@/components/Card.tsx";
import { Toolbar } from "@/components/Toolbar.tsx";
import { createFileRoute } from "@tanstack/react-router";
import { documentData } from "@/src/document";
import { load } from "@/src/server/users.$email.delete.server";
export const Route = createFileRoute("/_admin/users/$email/delete")({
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
  const { email, message } = data;
  return (
    <Card className="flex flex-col gap-2 max-w-md mx-auto">
      <Toolbar
        title={`Delete User ${email}`}
        actionsSlotLeft={<NavButton href="/users">Back</NavButton>}
      />
      <p>{message}</p>
    </Card>
  );
}
