import { c } from "@/contracts/_contractRouter.ts";
import * as v from "valibot";

import { verifyUserToken } from "./user/tokens/verify.ts";
import { createDNSRecord, editDNSRecord, listDNSRecords } from "./zones/zone_id/dns_records.ts";

export const apiCloudflareCom = c.router(
  {
    user: {
      tokens: {
        ...verifyUserToken,
      },
    },
    zones: {
      zone_id: {
        dns_records: {
          ...createDNSRecord,
          ...listDNSRecords,
          ...editDNSRecord,
        },
      },
    },
  },
  {
    baseHeaders: {
      authorization: v.string(),
    },
  },
);
