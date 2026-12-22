import type { RouteMethodNextResult } from "@tanstack/react-start";
import type { SessionFrontend } from "@/lib/db/schemas/sessions.table";
import type { UserFrontend } from "@/lib/db/schemas/users.table";
export interface AdminRequest {
  request: Request;
  params: Record<string, string>;
  context: { user: UserFrontend; session: SessionFrontend };
}

// A handler either ends the HTTP request or passes a typed view model to Start.
export async function handleForm<T extends object>(
  event: AdminRequest & { next: <C>(options: { context: C }) => RouteMethodNextResult<C> },
  load: (request: AdminRequest) => Promise<T | Response>,
  methods: readonly string[] = ["GET", "HEAD", "POST"],
) {
  if (!methods.includes(event.request.method))
    return new Response(null, { status: 405, headers: { Allow: methods.join(", ") } });
  const data = await load(event);
  if (data instanceof Response) return data;
  return event.next({ context: { data } });
}
