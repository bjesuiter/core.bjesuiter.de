/**
 * Usage from a route handler:
 *
 * ```ts
 * return redirectTo("/login");
 * ```
 */
function redirectTo(relativePath: string, init?: HeadersInit) {
  const headers = new Headers(init);
  headers.set("location", relativePath);
  return new Response(null, {
    status: 303,
    headers,
  });
}

export function redirectToLogin(headers?: HeadersInit) {
  return redirectTo("/login", headers);
}

export function redirectToHome() {
  return redirectTo("/home");
}
