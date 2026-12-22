import z from "zod/v4";

const CheckboxSchema = z
  .literal("on")
  .optional()
  .transform((value) => value === "on");

// Characters that would turn a DNS name into a URL with a path, port or login.
export const DnsNameSchema = z
  .string()
  .trim()
  .regex(/^[^\s/\\?#@:%]+$/, "Enter a DNS name such as home.example.com");

const DnsRecordsSchema = z
  .array(z.object({ record_name: DnsNameSchema, zone_id: z.string().min(1) }))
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
