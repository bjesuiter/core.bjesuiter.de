# coresvc

TanStack Start on Cloudflare Workers. Each URL has a file route in
`src/routes`. The login component hydrates through Start. Administrative
routes return streamed React documents from Start server handlers so forms
can still POST directly and return HTML, plain errors or redirects. Navigation
reloads the document. Only the sidebar and password choice hydrate on these
pages. The views and business logic live in `routes`. The server enforces
the session check before dispatching any protected page, including POST.

## Development

Use Bun, Node (tested with 26) on PATH. Install with
`bun install --frozen-lockfile`. The project includes Varlock, Cloudflare CLI
and the Cloudflare Vite plugin v2. Worker settings live in `cloudflare.config.ts`.

1. Choose a committed resolver profile, for example
   `printf 'DEV_ENV=jb\n' > .env.local` on a new checkout. Keep this selector
   ignored. For jb, populate macOS Keychain service `varlock` with the account
   names referenced by `.env.jb`. The resolver uses the security CLI. Use
   a development Turso database. Remove competing .dev.vars
   files, which override process variables.
2. Run `bun run dev`. Varlock supplies process variables to Vite. Development mode selects STAGE=local.
   Re-run `bun run assets` after changing Tailwind classes or client controls.
   For a local production build use `bun run build` then `bun run preview`.
   Preview uses STAGE=workers and secure cookies. Local execution still uses the selected remote Turso DB and can contact
   Cloudflare with stored service tokens. Never use live credentials for tests.
3. `bun run test` rebuilds and runs the Worker in Miniflare with synthetic
   secrets and intercepted outbound HTTP. `bun run type-check` checks TS.
   `bunx cf deploy --prebuilt --dry-run` verifies the generated Worker and assets.
   Run `bun run cf-typegen` to refresh generated binding types.
   Run `bun run check` for the full check.
4. Database helpers are `bun run db-studio-dev`, `bun run db-studio-prod`,
   `bun run db-push-dev` and `bun run db-push-prod`. The prod helpers use
   LOCAL_DRIZZLE_STUDIO_DB_URL and LOCAL_DRIZZLE_STUDIO_DB_AUTH via Varlock.
   Push changes schema. Neither push is part of this migration.

## Manual deployment

Use `bunx cf auth login` and `bunx cf auth whoami`. Select the bjesuiter
account via CLOUDFLARE_ACCOUNT_ID. Run `bun run check`, then `bun run deploy`
to publish coresvc at https://core.bjesuiter.de. No schema push is needed.
The Worker uses the existing Turso database. Keep CORE_DATABASE_URL,
TURSO_AUTH_TOKEN and CORE_ROOT_USER_EMAIL configured as Worker secrets.
The email protects the root account against deletion. CORE_ROOT_USER_LABEL
and CORE_ROOT_USER_PASSWORD are only used by the local bootstrap route.
The current Worker configuration still declares both secrets.

Keep the previous Deno endpoint available until all DDNS clients are verified.
For rollback, point migrated clients back to https://coresvc.bjesuiter.deno.net
with the same path and credentials. Both deployments share Turso. No KV
migration is needed. Changing hosts requires signing in again.

## DDNS contract and verification limits

GET or POST /ddns/{ddnsProfileId} with Basic auth. Supply ip or ipv4 for A
and ipv6 for AAAA as enabled. Missing profile returns 404, bad credentials 401,
wrong configured agent 403, missing required IP 400, provider errors 500,
success 200 OK. No IP inference from the proxy address. The Worker reads
CF-Connecting-IP only for tracing.

The local suite exercises login validation, wrong and correct passwords,
cookie-based session lookup, protected routes, logout, DDNS rejection paths
and A creation plus AAAA replacement with timestamp writes against fixtures.
It does not prove live DB permissions, DNS propagation or live provider
update behavior, browser interactions or every administrative mutation.
No production credentials, KV contents or authenticated live pages were checked.

References: [Cloudflare Start guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/),
[Start server routes](https://tanstack.com/start/latest/docs/framework/react/guide/server-routes),
[secrets](https://developers.cloudflare.com/workers/configuration/secrets/),
[custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).
