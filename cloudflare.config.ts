import { bindings, defineConfig } from "cf/config";

export default defineConfig(({ mode }) => ({
  worker: {
    name: "coresvc",
    entrypoint: "@tanstack/react-start/server-entry",
    compatibilityDate: "2026-05-01",
    compatibilityFlags: ["nodejs_compat"],
    domains: ["core.bjesuiter.de"],
    workersDev: false,
    previewUrls: false,
    observability: {
      redactQueryString: true,
      // Request paths can contain emails, session IDs and DDNS identifiers.
      logs: { enabled: true, invocationLogs: false },
    },
    env: {
      STAGE: bindings.text(mode === "development" ? "local" : "workers"),
      CORE_DATABASE_URL: bindings.secret(),
      TURSO_AUTH_TOKEN: bindings.secret(),
      CORE_ENCRYPTION_KEY: bindings.secret(),
      CORE_ROOT_USER_EMAIL: bindings.secret(),
      CF_VERSION_METADATA: bindings.versionMetadata(),
      // Only the local bootstrap route reads these.
      ...(mode === "development" && {
        CORE_ROOT_USER_LABEL: bindings.secret(),
        CORE_ROOT_USER_PASSWORD: bindings.secret(),
      }),
    },
  },
}));
