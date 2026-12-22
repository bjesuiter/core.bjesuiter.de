import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { routeTree } from "@/src/routeTree.gen";
export function getRouter() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 15000, retry: false } },
  });
  // Mount uncontrolled fields only after stale queries have refreshed.
  const router = createRouter({
    defaultStaleReloadMode: "blocking",
    routeTree,
    context: { queryClient },
  });
  setupRouterSsrQueryIntegration({ router, queryClient });
  return router;
}
