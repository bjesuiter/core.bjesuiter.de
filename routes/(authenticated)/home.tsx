import { define } from "@/lib/page.ts";

export default define.page(async (ctx) => {
  const deploymentId = process.env.WORKER_VERSION ?? "unknown";
  // const { user } = ctx.state;
  const authResult = await ctx.state.authPromise;

  if (authResult.type === "response") {
    return authResult.response;
  }
  const { user } = authResult;

  return (
    <div className="flex flex-col gap-4">
      <h1>Authenticated Homepage</h1>
      <section>
        <p>Welcome, {user.label}</p>
        <p>User Email: {user.email}</p>
        <p>User ID: {user.id}</p>
      </section>

      <hr className="my-4 border-b border-gray-300" />

      <footer className="text-sm text-gray-500 text-center justify-self-end">
        <p>
          WORKER_VERSION: {deploymentId}
        </p>
      </footer>
    </div>
  );
});
