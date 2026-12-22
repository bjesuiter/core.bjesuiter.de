import { c } from "@/contracts/_contractRouter.ts";
import * as v from "valibot";

import { cfEnvelope } from "@contracts/api.cloudflare.com/_schemas/baseSchemas.ts";
import {
  cfDNSTypes,
  cfRecord,
  cfRecordResponse,
} from "@contracts/api.cloudflare.com/_schemas/dnsSchemas.ts";

export const listDNSRecords = c.router({
  list: {
    path: "/zones/:zone_id/dns_records",
    method: "GET",
    pathParams: v.object({
      zone_id: v.pipe(v.string(), v.length(32)),
    }),
    query: v.object({
      // Cloudflare names nested filters with dots. ts-rest would encode an object as name[exact].
      "name.exact": v.exactOptional(v.string()),
      direction: v.exactOptional(v.union([v.literal("asc"), v.literal("desc")]), "asc"),
      match: v.exactOptional(v.union([v.literal("all"), v.literal("any")]), "all"),
      tag_match: v.exactOptional(v.union([v.literal("all"), v.literal("any")]), "all"),
      order: v.exactOptional(
        v.union([
          v.literal("type"),
          v.literal("name"),
          v.literal("content"),
          v.literal("ttl"),
          v.literal("proxied"),
        ]),
        "type",
      ),
      page: v.exactOptional(v.pipe(v.number(), v.minValue(1)), 1),
      per_page: v.exactOptional(v.pipe(v.number(), v.minValue(1), v.maxValue(5000000)), 100),
      proxied: v.exactOptional(v.boolean()),
      type: v.exactOptional(cfDNSTypes),
    }),
    responses: {
      200: v.object({
        ...cfEnvelope.entries,
        result: v.nullish(v.array(cfRecordResponse)),
        result_info: v.nullish(
          v.object({
            count: v.exactOptional(v.number()),
            page: v.exactOptional(v.number()),
            per_page: v.exactOptional(v.number()),
            total: v.exactOptional(v.number()),
          }),
        ),
      }),
    },
  },
});

export const createDNSRecord = c.router({
  create: {
    path: "/zones/:zone_id/dns_records",
    method: "POST",
    pathParams: v.object({
      zone_id: v.pipe(v.string(), v.length(32)),
    }),
    body: cfRecord,
    responses: {
      200: v.object({
        ...cfEnvelope.entries,
        result: v.nullish(cfRecordResponse),
      }),
    },
  },
});

// PATCH keeps the fields that are not sent, such as proxied, ttl, comment and tags.
export const editDNSRecord = c.router({
  edit: {
    path: "/zones/:zone_id/dns_records/:record_id",
    method: "PATCH",
    pathParams: v.object({
      zone_id: v.pipe(v.string(), v.length(32)),
      record_id: v.pipe(v.string(), v.length(32)),
    }),
    body: v.object({
      name: v.string(),
      type: v.union([v.literal("A"), v.literal("AAAA")]),
      content: v.string(),
    }),
    responses: {
      200: v.object({
        ...cfEnvelope.entries,
        result: v.nullish(cfRecordResponse),
      }),
    },
  },
});
