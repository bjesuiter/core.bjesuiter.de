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
   Workers Builds uses root /, build command `bun run build` and deploy command
   `bunx cf deploy --prebuilt`. The build script generates CSS and client controls
   before invoking `cf build`. Keep runtime secrets out of build variables.
4. Database helpers are `bun run db-studio-dev`, `bun run db-studio-prod`,
   `bun run db-push-dev` and `bun run db-push-prod`. The prod helpers use
   LOCAL_DRIZZLE_STUDIO_DB_URL and LOCAL_DRIZZLE_STUDIO_DB_AUTH via Varlock.
   Push changes schema. Neither push is part of this migration.

## Operator runbook (manual, after approval)

1. Record the current Deno deployment/version and each caller's base URL.
   The verified login is https://coresvc.bjesuiter.deno.net/login. Its form
   uses email, password and Login with the password visibility control.
   The Deno-owned hostname cannot be repointed through your zone.
   Confirm the intended custom hostname (candidate core.bjesuiter.de),
   Cloudflare account and active zone. Export existing DNS records, TTLs,
   proxy status, routing rules and Deno domain mapping. Lower applicable TTLs
   a day ahead. Keep Deno running throughout the rollback window.
2. Take a Turso restore point/export and check that recovery is available.
   Use the **same** production database, token with read/write privileges,
   and root identity. No schema push, seed or data copy. Users, salted hashes,
   sessions, connected services including Cloudflare keys, and DDNS profiles
   including credentials and last-used timestamps stay in Turso. Keep the
   web libSQL client, snake_case, BLOB and ISO mappings. A different hostname
   requires signing in again because session_token is host-only.
3. KV audit found one unused helper opening Deno KV and writing the latest
   request under ["ddns","update",host,"latest"]. The only call was commented
   out. No reads or live session/user dependency. No KV binding or import.
   Historical keys were not inspected. Export them separately from Deno before
   retirement if needed for retention.
4. Use `bunx cf auth login` and `bunx cf auth whoami`. Confirm that
   coresvc is available or belongs to this service. In Workers & Pages create
   a placeholder Worker named coresvc without custom domains, disable workers.dev
   and preview URLs, then add these encrypted secrets under Settings →
   Variables and Secrets and deploy the settings. Keep STAGE=workers as
   configured. Do not upload profile files or Drizzle Studio credentials.

   - CORE_DATABASE_URL
   - TURSO_AUTH_TOKEN
   - CORE_ROOT_USER_EMAIL
   - CORE_ROOT_USER_LABEL
   - CORE_ROOT_USER_PASSWORD

   DDNS uses per-service tokens in Turso. The legacy authenticated SDK demo
   /dev/cf optionally uses CLOUDFLARE_DDNS_API_TOKEN. WORKER_VERSION is optional
   display metadata. Restrict /utils/register-root at the edge before exposing
   the service. This legacy public bootstrap URL writes on GET. Do not visit
   it for an existing database. Restrict /dev/* as appropriate.
5. Run the tests, type check and dry run above. After approval run
   `bun run deploy` in the verified account. No custom domain is committed.
   To rehearse first, repeat under a distinct Worker name with an isolated
   database, disposable DNS zone and test credentials. Confirm login/logout,
   navigation, service forms and a disposable DDNS update there.
6. In Workers & Pages → coresvc → Settings → Domains & Routes → Add →
   Custom Domain, enter the agreed hostname. Resolve conflicting DNS records
   only during the approved window after recording them. Wait for active TLS.
   Bypass caches for dynamic pages and APIs. Do not challenge DDNS clients or
   strip Authorization, query strings or User-Agent. Verify GET /login and
   /styles.css, unauthenticated /home → 303 /login, and logs for errors.
   Change Deno-host callers individually to the new HTTPS origin. Retain the
   path, method, profile ID, Basic auth and exact configured User-Agent.
   Watch 4xx/5xx, login failures and the next scheduled DNS updates.
7. Roll back by switching direct callers back to the recorded Deno origin,
   removing the Worker custom domain and restoring previous DNS, proxy and
   Deno mapping. Verify TLS, login and caller results again. Both versions use
   the same schema. Avoid restoring an old database over new writes. DNS
   record changes made by callers require separate reversal if incorrect.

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
