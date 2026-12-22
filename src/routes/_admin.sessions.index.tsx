import { DeleteButton } from "@/components/DeleteButton";

import { Toolbar } from "@/components/Toolbar.tsx";

import { createFileRoute, Link } from "@tanstack/react-router";
import { load } from "@/src/server/sessions.server";
import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/src/auth";
import { pageNumber } from "@/src/pagination";
const getData = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(pageNumber)
  .handler(({ context, data }) => load(context.session.id, data));
export const Route = createFileRoute("/_admin/sessions/")({
  validateSearch: (search) => ({
    page: search.page === undefined ? undefined : pageNumber(search.page),
  }),
  loaderDeps: ({ search }) => ({ page: search.page ?? 0 }),
  loader: ({ deps }) => getData({ data: deps.page }),
  component: Page,
});
function Page() {
  const data = Route.useLoaderData();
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
                  <DeleteButton action={`/sessions/${session.sessionId}/delete`} />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
