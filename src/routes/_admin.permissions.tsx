import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_admin/permissions")({ component: Page });
function Page() {
  return (
    <div>
      <h1>Permissions</h1>
    </div>
  );
}
