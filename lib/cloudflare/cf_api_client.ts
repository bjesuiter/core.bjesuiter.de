import "cloudflare/shims/web";
import Cloudflare, { APIError } from "cloudflare";
import { envStore } from "@/utils/env_store.ts";
import { err, ResultAsync } from "neverthrow";

// TODO: FIX: This api client is the one and only for ALL users
let cfApiClientCache: Cloudflare | undefined;

export function getCfApiClient(apiToken = envStore.CLOUDFLARE_DDNS_API_TOKEN) {
  // Don't use cache if custom apiToken provided (for multi-user support)
  if (apiToken !== envStore.CLOUDFLARE_DDNS_API_TOKEN) {
    return new Cloudflare({
      apiToken,
    });
  }

  if (!cfApiClientCache) {
    cfApiClientCache = new Cloudflare({
      apiToken,
    });
  }
  return cfApiClientCache;
}

/* Helper functions*/
function isCfApiError(err: unknown): err is APIError {
  return err instanceof Cloudflare.APIError;
}

export enum GeneralCfApiErrors {
  InvalidApiKey = "InvalidApiKey",
  UnknownCfApiError = "UnknownCfApiError",
}

/*Main functions*/

export function validateCloudflareApiKey(
  apiKey: string,
): ResultAsync<true, { type: GeneralCfApiErrors; innerError: unknown }> {
  // 1. get promise
  const cfResponsePromise = getCfApiClient().user.tokens.verify({
    headers: {
      "X.Auth-Token": apiKey,
    },
  });

  // 2. create mapping function for cf api errors
  const mapCfErrors = (e: unknown) => {
    if (isCfApiError(e)) {
      return err({ type: GeneralCfApiErrors.InvalidApiKey, innerError: e });
    }
    return err({ type: GeneralCfApiErrors.UnknownCfApiError, innerError: e });
  };

  // 3. construct neverthrow ResultAsync
  const cfResponseResult = ResultAsync.fromPromise(cfResponsePromise, mapCfErrors)
    .map(() => true as const)
    .mapErr((e) => ({
      type: GeneralCfApiErrors.UnknownCfApiError,
      innerError: e,
    }));

  // return the result
  return cfResponseResult;
}
