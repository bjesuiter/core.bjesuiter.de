import { getRequest } from "@tanstack/react-start/server";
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
  return event.next({ context: { data, submitted: event.request.method === "POST" } });
}

// Reuse the document handlers without forwarding Start's RPC envelope as form data.
export async function runForm<T extends object>(
  load: (event: AdminRequest) => Promise<T | Response>,
  context: AdminRequest["context"],
  params: Record<string, string>,
  body?: FormData,
) {
  const incoming = getRequest();
  const origin = incoming.headers.get("origin");
  const request = new Request(incoming.url, {
    method: body ? "POST" : "GET",
    headers: origin ? { origin } : {},
    body,
  });
  const result = await load({ request, context, params });
  if (!(result instanceof Response)) return { kind: "view" as const, value: result };
  if (result.status === 303)
    return { kind: "redirect" as const, to: result.headers.get("location")! };
  return { kind: "error" as const, message: await result.text() };
}
