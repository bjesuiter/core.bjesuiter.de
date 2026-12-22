import { createStart, createMiddleware } from "@tanstack/react-start";
const redactErrors = createMiddleware().server(async ({ request, next }) => {
  try {
    return await next();
  } catch (error) {
    if (error instanceof Response || process.env.STAGE === "local") throw error;
    console.error("Request failed", request.method, "[redacted]");
    return new Response("Internal Server Error", { status: 500 });
  }
});
export const startInstance = createStart(() => ({ requestMiddleware: [redactErrors] }));
