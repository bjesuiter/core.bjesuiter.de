import { createMiddleware } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { redirect } from "@tanstack/react-router";
import { authenticate } from "@/src/server/session.server";
import { redirectToLogin } from "@/utils/routing";

export const requireSession = createMiddleware().server(async ({ request, next }) => {
  const result = await authenticate(request);
  if (result.isErr()) return redirectToLogin();
  return next({ context: result.value });
});

// Client navigations invoke server functions independently of the document route.
export const requireUser = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const result = await authenticate(getRequest());
  if (result.isErr()) throw redirect({ to: "/login" });
  setResponseHeader("Cache-Control", "private, no-store");
  return next({ context: result.value });
});
