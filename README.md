# coresvc

TanStack Start and React on Cloudflare Workers. File routes live in
`src/routes`. The pathless `_admin` layout guards document requests and owns
the sidebar. List pages and home use authenticated Start server functions.
Native form handlers pass only display data through Start's server context
to the React route loader. Keep database access in `src/server` and never
return complete database rows containing credentials to a loader.
Login, logout and DDNS retain their HTTP request and response contracts.
Administrative deletes require POST. Reading a delete URL returns 405 after authentication.

Only the root account (CORE_ROOT_USER_EMAIL) can add and delete users and see or
end other users' sessions. Users can edit their own profile.
All users can change their own password, which signs out their other devices and
counts wrong current passwords as failed logins. A connected service
or user can only be deleted once no DDNS profile or service depends on it.
After five failed logins in a row an IP address (IPv6: a /64 network) has to wait
30 seconds. The wait doubles with each further failure up to one hour. A
successful login or a day without attempts resets it.
`src/start.ts` rejects cross-site writes and keeps error details, which can
contain SQL parameters, out of responses and logs. `/ddns/` is exempt from the
cross-site check because its clients use Basic auth.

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
   secrets, an in-memory SQLite database with the project schema and
   intercepted outbound HTTP. `bun run type-check` generates binding types and checks TS.
   `bunx cf deploy --prebuilt --dry-run` verifies the generated Worker and assets.
   Run `bun run cf-typegen` to refresh generated binding types.
   Run `bun run check` for the full check.
4. Database helpers are `bun run db-studio-dev`, `bun run db-studio-prod`,
   `bun run db-push-dev` and `bun run db-push-prod`. The prod helpers use
   LOCAL_DRIZZLE_STUDIO_DB_URL and LOCAL_DRIZZLE_STUDIO_DB_AUTH via Varlock.
   Push changes the schema of the selected database.

## Manual deployment

Use `bunx cf auth login` and `bunx cf auth whoami`. Select the bjesuiter
account via CLOUDFLARE_ACCOUNT_ID. Run `bun run check`, then `bun run deploy`
to publish coresvc at https://core.bjesuiter.de.
The login needs the login_attempts table. Run `bun run db-push-prod` before the
first deployment that includes it. The table is additive, so the previous Deno
deployment keeps working.
The Worker uses the existing Turso database. Keep CORE_DATABASE_URL,
TURSO_AUTH_TOKEN, CORE_ENCRYPTION_KEY and CORE_ROOT_USER_EMAIL configured as
Worker secrets. CORE_ENCRYPTION_KEY encrypts the stored Cloudflare API keys with
AES-256-GCM. If it is lost, every API key has to be entered again.
The email identifies the root account. CORE_ROOT_USER_LABEL and
CORE_ROOT_USER_PASSWORD are only used by the local bootstrap route and are not
part of the production configuration.

Keep the previous Deno endpoint available until all DDNS clients are verified.
For rollback, point migrated clients back to https://coresvc.bjesuiter.deno.net
with the same path and credentials. Both deployments share Turso. No KV
migration is needed. Changing hosts requires signing in again.

Passwords are stored as PBKDF2-SHA-256 hashes. Older SHA-256 hashes are upgraded
at the next login. The previous Deno deployment cannot check upgraded passwords,
so after a rollback only its DDNS endpoint keeps working for those users.

## DDNS contract and verification limits

GET or POST /ddns/{ddnsProfileId} with Basic auth. Supply ip or ipv4 for A
and ipv6 for AAAA as enabled. Other methods return 405, a missing profile 404,
bad credentials 401, a wrong configured agent 403, a missing or invalid required
IP 400, a profile without DNS records or enabled IP versions 409, provider
errors 500, success 200 OK. No IP inference from the proxy address. Updates only
change the address of a record and keep its proxy, TTL, comment and tag settings.
New records get a TTL of 120 seconds.

The local suite exercises login, sessions, permissions, cross-site protection,
user, service and profile changes through documents and server functions, the
DDNS contract and database failures against fixtures.
It does not prove live DB permissions, DNS propagation or live provider
update behavior or browser interactions.
No production credentials, KV contents or authenticated live pages were checked.

References: [Cloudflare Start guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/),
[Start server routes](https://tanstack.com/start/latest/docs/framework/react/guide/server-routes),
[secrets](https://developers.cloudflare.com/workers/configuration/secrets/),
[custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).
