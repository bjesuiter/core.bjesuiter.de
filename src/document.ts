import { redirect } from "@tanstack/react-router";

// Native form submissions supply the result through Start's server context.
// Never retry a mutation from a client loader.
export function documentData<T>(context: { data: T } | undefined, href: string): T {
  if (!context) throw redirect({ href, reloadDocument: true });
  return context.data;
}
