import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start";
import { isNotFound, isRedirect } from "@tanstack/react-router";

const redactErrors = createMiddleware().server(async ({ request, next }) => {
  try {
    return await next();
  } catch (error) {
    if (error instanceof Response || process.env.STAGE === "local") throw error;
    console.error("Request failed", request.method, "[redacted]");
    return new Response("Internal Server Error", { status: 500 });
  }
});

// Start serializes thrown errors for the client. Database errors contain SQL parameters.
const redactFunctionErrors = createMiddleware({ type: "function" }).server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error instanceof Response || isRedirect(error) || isNotFound(error)) throw error;
    if (process.env.STAGE === "local") throw error;
    console.error("Server function failed", "[redacted]");
    throw new Error("Internal Server Error");
  }
});

// Native form posts need the same protection as server functions. DDNS clients use Basic auth.
const csrf = createCsrfMiddleware({
  filter: ({ request, handlerType }) =>
    handlerType === "serverFn" ||
    (!["GET", "HEAD"].includes(request.method) &&
      !new URL(request.url).pathname.startsWith("/ddns/")),
});

export const startInstance = createStart(() => ({
  requestMiddleware: [redactErrors, csrf],
  functionMiddleware: [redactFunctionErrors],
}));
