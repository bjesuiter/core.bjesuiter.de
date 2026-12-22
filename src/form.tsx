import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import type { FormEvent } from "react";

type Result<T> =
  | { kind: "view"; value: T }
  | { kind: "redirect"; to: string }
  | { kind: "error"; message: string };
export async function readView<T>(response: Promise<Result<T>>) {
  const result = await response;
  if (result.kind !== "view")
    throw new Error(result.kind === "error" ? result.message : "Unexpected redirect");
  return result.value;
}

export function useAdminForm<T>(
  initial: T,
  save: (options: { data: FormData }) => Promise<Result<T>>,
  target: string,
) {
  const router = useRouter();
  const client = useQueryClient();
  const submit = useServerFn(save);
  const mutation = useMutation({
    gcTime: 0,
    mutationFn: (data: FormData) => submit({ data }),
    onSuccess: async (result) => {
      if (result.kind === "error") return;
      await client.invalidateQueries({ queryKey: ["admin"] });
      if (result.kind === "view") await router.invalidate();
      if (result.kind === "redirect") await router.navigate({ to: result.to });
    },
  });
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    const body = new FormData(event.currentTarget);
    body.set("_target", target);
    mutation.mutate(body);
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
