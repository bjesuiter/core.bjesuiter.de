import {
  queryOptions,
  useSuspenseQuery,
  type QueryClient,
  type UseSuspenseQueryOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import type { FormEvent, ComponentType } from "react";

type Result<T> =
  | { kind: "view"; value: T }
  | { kind: "redirect"; to: string }
  | { kind: "error"; message: string };
export type ViewData<F extends (...args: never[]) => unknown> = Extract<
  Awaited<ReturnType<F>>,
  { kind: "view"; value: unknown }
>["value"];

// Scoped to the router, including when several saves overlap.
const refreshes = new WeakMap<QueryClient, Set<Promise<void>>>();

// Service labels appear in DDNS lists and selectors. User changes also affect
// the homepage and sessions, and deleting a user can remove owned resources.
export async function invalidateAdmin(client: QueryClient, resource: string) {
  const affected =
    resource === "connected-services"
      ? ["connected-services", "ddns-profiles", "ddns"]
      : resource === "ddns" || resource === "ddns-profiles"
        ? ["ddns", "ddns-profiles"]
        : [resource];
  const filters = {
    queryKey: ["admin"],
    predicate: ({ queryKey }: { queryKey: readonly unknown[] }) =>
      queryKey[2] !== "revalidate" &&
      (resource === "users" || affected.includes(String(queryKey[1]))),
  };
  // Let pending route loaders settle before invalidating. Cancelling an initial
  // fetch would reject the navigation that is waiting for it.
  const pending = client.getQueryCache().findAll({ ...filters, fetchStatus: "fetching" });
  if (pending.length) {
    void client.invalidateQueries({ ...filters, refetchType: "none" });
    await Promise.allSettled(pending.map((query) => query.promise));
  }
  await client.invalidateQueries(filters);
}
export function viewOptions<T extends object>(
  resource: string,
  action: string,
  target: string,
  read: () => Promise<Result<T>>,
) {
  return queryOptions({
    queryKey: ["admin", resource, action, target],
    // Explicit token checks must run on every visit, never on window focus.
    staleTime: action === "revalidate" ? 0 : 15000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async () => {
      const result = await read();
      if (result.kind !== "view")
        throw new Error(result.kind === "error" ? result.message : "Unexpected redirect");
      return result.value;
    },
  });
}

// Native POST responses can contain one-time credentials. Only seed GET views.
export async function loadView<T extends object>(
  client: QueryClient,
  options: ReturnType<typeof viewOptions<T>>,
  serverContext?: { submitted: boolean; data: T },
) {
  if (serverContext?.submitted) return serverContext.data;
  if (serverContext) client.setQueryData(options.queryKey, serverContext.data);
  else {
    // Forms can share defaults across routes (edit, duplicate, service selectors).
    // Let pending writes finish before mounting uncontrolled fields.
    const filter = { mutationKey: ["admin-write"] };
    if (client.isMutating(filter)) {
      await new Promise<void>((resolve) => {
        const unsubscribe = client.getMutationCache().subscribe(() => {
          if (!client.isMutating(filter)) {
            unsubscribe();
            resolve();
          }
        });
      });
    }
    const pending = refreshes.get(client);
    if (pending?.size) await Promise.allSettled(pending);
    await client.fetchQuery(options);
  }
  return null;
}

type ViewProps<T extends object> = {
  options: UseSuspenseQueryOptions<T, Error, T, string[]>;
  component: ComponentType<{ initial: T }>;
};
export function QueryView<T extends object>({
  submitted,
  ...props
}: ViewProps<T> & { submitted: T | null }) {
  if (submitted) return <props.component initial={submitted} />;
  return <ReadView {...props} />;
}
function ReadView<T extends object>({ options, component: View }: ViewProps<T>) {
  const { data } = useSuspenseQuery(options);
  return <View initial={data} />;
}

export function useAdminForm<T>(
  resource: string,
  initial: T,
  save: (options: { data: FormData }) => Promise<Result<T>>,
  target: string,
) {
  const router = useRouter();
  const client = useQueryClient();
  const submit = useServerFn(save);
  const mutation = useMutation({
    mutationKey: ["admin-write", resource, target],
    gcTime: 0,
    mutationFn: (data: FormData) => submit({ data }),
    onSuccess: (result) => {
      if (result.kind === "error") return;
      // Publish one-time credentials without waiting for background reads.
      const pending = refreshes.get(client) ?? new Set<Promise<void>>();
      refreshes.set(client, pending);
      const refresh = invalidateAdmin(client, resource);
      pending.add(refresh);
      void refresh.finally(() => pending.delete(refresh));
    },
  });
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    const body = new FormData(event.currentTarget);
    body.set("_target", target);
    const location = router.latestLocation;
    mutation.mutate(body, {
      onSuccess(result) {
        if (result.kind === "redirect" && router.latestLocation === location)
          void router.navigate({ to: result.to });
      },
    });
  }
  const result = mutation.data;
  const error = mutation.isError
    ? "Could not save changes. Please try again."
    : result?.kind === "error"
      ? result.message
      : null;
  return {
    data: result?.kind === "view" ? result.value : initial,
    reset: mutation.reset,
    onSubmit,
    pending: mutation.isPending,
    alert: error && <p role="alert">{error}</p>,
  };
}
