import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { DeleteButton } from "@/components/DeleteButton";

import { Toolbar } from "@/components/Toolbar.tsx";

import { createFileRoute, Link } from "@tanstack/react-router";
import { load } from "@/src/server/sessions.server";
import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/src/auth";
import { pageNumber } from "@/src/pagination";
import { load as deleteItem } from "@/src/server/sessions.$sessionId.delete.server";
import { getRequest } from "@tanstack/react-start/server";
import z from "zod/v4";
const remove = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.string().min(1))
  .handler(async ({ context, data }) => {
    const result = await deleteItem({
      context,
      params: { sessionId: data },
      request: getRequest(),
    });
    return result.view === "deleted"
      ? "Deleted"
      : result.view === "missing"
        ? "Not found"
        : "Cannot delete your current session.";
  });
const getData = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(pageNumber)
  .handler(({ context, data }) => load(context.session.id, data));
const options = (page: number) =>
  queryOptions({ queryKey: ["admin", "sessions", page], queryFn: () => getData({ data: page }) });
export const Route = createFileRoute("/_admin/sessions/")({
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
  const { page, sessions, itemsPerPage, currentSession } = data;
  return (
    <div className="flex flex-col gap-6">
      <Toolbar title="Sessions">
        <Link
          className="primary-btn"
          to="/sessions"
          search={{ page: page - 1 }}
          disabled={page - 1 < 0}
        >
          Previous Page
        </Link>
        <span>Page: {page + 1}</span>
        <Link
          className="primary-btn"
          to="/sessions"
          search={{ page: page + 1 }}
          disabled={sessions.length < itemsPerPage}
        >
          Next Page
        </Link>
      </Toolbar>

      {/* Sessions Table */}
      <table className="text-left">
        <thead>
          <tr>
            <th>Session ID</th>
            <th>User Email</th>
            <th>Created At</th>
            <th>Current Session</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {sessions.map((session) => (
            <tr key={session.sessionId}>
              <td>{session.sessionId}</td>
              <td>{session.userEmail}</td>
              <td className="font-mono text-sm">{session.createdAt}</td>
              <td>{session.sessionId === currentSession.id ? "Your current session" : ""}</td>
              <td className="flex gap-2 p-2">
                {session.sessionId !== currentSession.id && (
                  <DeleteButton resource="sessions" id={session.sessionId} remove={remove} />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
