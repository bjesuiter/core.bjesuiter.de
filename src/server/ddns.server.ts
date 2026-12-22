import { type CloudflareClient, createCloudflareClient } from "@/lib/cloudflare/client.ts";
import { db } from "@/lib/db/index.ts";
import { ConnectedServicesTable } from "@/lib/db/schemas/connected_services.table.ts";
import { DDNSProfilesTable } from "@/lib/db/schemas/ddns_profiles.table.ts";
import { DnsNameSchema } from "@/schemas/ddns/profileForm.ts";
import { decryptSecret } from "@/utils/encryption.ts";
import { envStore } from "@/utils/env_store.ts";
import { constantTimeEqual, verifyToken } from "@/utils/auth_helpers.ts";
import { and, eq } from "drizzle-orm";
import pMap from "p-map";
import z from "zod/v4";

type IpUpdate = { type: "A" | "AAAA"; content: string };

/**
 * Request URL Example:
 * POST https://core.bjesuiter.de/ddns/2c4d5b14-a365-4fa4-a174-ae4c618a8c28?ip=YOUR_IP
 *
 * Auth:
 * authorization: Basic base64(username:password)
 *
 * User Agent (optional, depending on profile configuration):
 * user-agent: Synology DDNS Updater/72806 support@synology.com
 */
export async function updateProfile(req: Request, profileId: string): Promise<Response> {
  if (req.method !== "GET" && req.method !== "POST")
    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, POST" } });

  const [profile] = await db
    .select({
      dnsRecords: DDNSProfilesTable.dnsRecords,
      ddnsUsername: DDNSProfilesTable.ddnsUsername,
      ddnsPassword: DDNSProfilesTable.ddnsPassword,
      allowedUserAgent: DDNSProfilesTable.allowedUserAgent,
      serviceId: ConnectedServicesTable.id,
      apiKey: ConnectedServicesTable.api_key,
      ipv4Enabled: DDNSProfilesTable.ipv4Enabled,
      ipv6Enabled: DDNSProfilesTable.ipv6Enabled,
    })
    .from(DDNSProfilesTable)
    .leftJoin(
      ConnectedServicesTable,
      and(
        eq(DDNSProfilesTable.connectedServiceId, ConnectedServicesTable.id),
        eq(DDNSProfilesTable.ownedBy, ConnectedServicesTable.owned_by),
      ),
    )
    .where(eq(DDNSProfilesTable.id, profileId))
    .limit(1);
  if (!profile) return new Response("Not found", { status: 404 });

  if (!(await isAuthorized(req, profile.ddnsUsername, profile.ddnsPassword)))
    return new Response("Unauthorized", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="ddns"' },
    });

  if (profile.allowedUserAgent && req.headers.get("user-agent") !== profile.allowedUserAgent)
    return new Response("Forbidden", { status: 403 });

  // Reporting success here would hide a profile that never updates anything.
  if (!profile.dnsRecords.length || (!profile.ipv4Enabled && !profile.ipv6Enabled))
    return new Response("Conflict - profile has no DNS records or IP versions enabled", {
      status: 409,
    });

  const search = new URL(req.url).searchParams;
  const updates: IpUpdate[] = [];
  if (profile.ipv4Enabled) {
    const ip = search.get("ip") || search.get("ipv4");
    if (!ip) return new Response("Bad Request - missing ipv4 parameter", { status: 400 });
    if (!z.ipv4().safeParse(ip).success)
      return new Response("Bad Request - invalid ipv4 parameter", { status: 400 });
    updates.push({ type: "A", content: ip });
  }
  if (profile.ipv6Enabled) {
    const ip = search.get("ipv6");
    if (!ip) return new Response("Bad Request - missing ipv6 parameter", { status: 400 });
    if (!z.ipv6().safeParse(ip).success)
      return new Response("Bad Request - invalid ipv6 parameter", { status: 400 });
    // Compare and store the compressed form that Cloudflare returns.
    updates.push({ type: "AAAA", content: new URL(`http://[${ip}]`).hostname.slice(1, -1) });
  }

  if (!profile.serviceId || !profile.apiKey) {
    console.error("DDNS profile has no usable connected service");
    return new Response("Internal Server Error - Missing API key", { status: 500 });
  }

  const client = createCloudflareClient(
    await decryptSecret(profile.apiKey, profile.serviceId, envStore.CORE_ENCRYPTION_KEY),
  );
  const results = await pMap(
    updates.flatMap((update) => profile.dnsRecords.map((record) => ({ record, update }))),
    ({ record, update }) => updateRecord(client, record, update),
    { concurrency: 8 },
  );
  if (results.includes(false)) return new Response("Internal Server Error", { status: 500 });

  // The DNS update is done. A failed timestamp must not make the client retry it.
  await db
    .update(DDNSProfilesTable)
    .set({ lastUsedAt: new Date().toISOString() })
    .where(eq(DDNSProfilesTable.id, profileId))
    .catch(() => console.error("Failed to store DDNS usage", "[redacted]"));

  return new Response("OK", { status: 200 });
}

async function isAuthorized(req: Request, username: string, storedPassword: string) {
  const [scheme, credentials] = req.headers.get("authorization")?.split(" ") ?? [];
  if (scheme?.toLowerCase() !== "basic") return false;
  const [name, password] = Buffer.from(credentials ?? "", "base64")
    .toString()
    .split(":");
  return (
    constantTimeEqual(Buffer.from(name), Buffer.from(username)) &&
    (await verifyToken(password ?? "", storedPassword))
  );
}

/** Returns whether the record now has the requested address. */
async function updateRecord(
  client: CloudflareClient,
  record: { record_name: string; zone_id: string },
  { type, content }: IpUpdate,
): Promise<boolean> {
  if (!DnsNameSchema.safeParse(record.record_name).success) {
    console.error("DDNS profile has an invalid record name");
    return false;
  }
  const params = { zone_id: record.zone_id };
  const name = toHost(record.record_name);
  try {
    const list = await client.zones.zone_id.dns_records.list({
      params,
      query: { type, "name.exact": name },
    });
    if (list.status !== 200) {
      console.error("Failed to list DNS records", list.status);
      return false;
    }

    // Never rely on the filter alone: updating the first hit could overwrite another host.
    const matches = (list.body.result ?? []).filter(
      (candidate) => candidate.type === type && toHost(candidate.name) === name,
    );
    // Cloudflare rejects identical records, so another match must not get the same address.
    if (matches.some((candidate) => candidate.content === content)) return true;

    const body = { name, type, content };
    const saved = matches.length
      ? await client.zones.zone_id.dns_records.edit({
          params: { ...params, record_id: matches[0].id },
          body,
        })
      : await client.zones.zone_id.dns_records.create({ params, body: { ...body, ttl: 120 } });
    if (saved.status !== 200) {
      console.error(`Failed to ${matches.length ? "update" : "create"} DNS record`, saved.status);
      return false;
    }
    return true;
  } catch {
    console.error("Failed to update DNS record", "[redacted]");
    return false;
  }
}

// Two spellings of one name can differ in case, a trailing dot or punycode.
function toHost(name: string): string {
  const trimmed = name.trim().replace(/\.$/, "");
  return URL.canParse(`http://${trimmed}`)
    ? new URL(`http://${trimmed}`).hostname
    : trimmed.toLowerCase();
}
