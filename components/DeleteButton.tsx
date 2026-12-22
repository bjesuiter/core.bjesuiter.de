import { invalidateAdmin } from "@/src/form";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useServerFn } from "@tanstack/react-start";

export function DeleteButton({
  resource,
  id,
  remove,
}: {
  resource: string;
  id: string;
  remove: (options: { data: string }) => Promise<string>;
}) {
  const client = useQueryClient();
  const submit = useServerFn(remove);

  const mutation = useMutation({
    mutationKey: ["admin-write", resource, id],
    mutationFn: () => submit({ data: id }),
    onSuccess: async () => {
      await invalidateAdmin(client, resource);
    },
  });
  return (
    <form
      action={`/${resource}/${encodeURIComponent(id)}/delete`}
      method="post"
      onSubmit={(event) => {
        event.preventDefault();
        if (!mutation.isPending) mutation.mutate();
      }}
    >
      <button disabled={mutation.isPending} type="submit" className="primary-btn">
        Delete
      </button>
      {mutation.isError ? (
        <p role="alert">Delete failed. Please try again.</p>
      ) : (
        mutation.data && <p role="status">{mutation.data}</p>
      )}
    </form>
  );
}
