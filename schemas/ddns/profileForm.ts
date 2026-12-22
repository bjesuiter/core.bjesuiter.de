import z from "zod/v4";

const CheckboxSchema = z
  .literal("on")
  .optional()
  .transform((value) => value === "on");

const DnsRecordsSchema = z
  .array(z.object({ record_name: z.string().min(1), zone_id: z.string().min(1) }))
  .min(1, "Add at least one DNS record");

export const DDNSProfileFormSchema = z
  .object({
    profile_name: z.string().min(1),
    connected_service_id: z.uuid(),
    dns_records: z
      .string()
      .transform((str, ctx) => {
        try {
          return JSON.parse(str) as unknown;
        } catch {
          ctx.addIssue({ code: "custom", message: "DNS records must be valid JSON" });
          return z.NEVER;
        }
      })
      .pipe(DnsRecordsSchema),
    allowed_user_agent: z.string().optional(),
    ipv4_enabled: CheckboxSchema,
    ipv6_enabled: CheckboxSchema,
  })
  .refine((profile) => profile.ipv4_enabled || profile.ipv6_enabled, {
    path: ["ipv4_enabled"],
    message: "Enable IPv4 or IPv6 updates",
  });
