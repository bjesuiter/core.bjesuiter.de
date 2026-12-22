import type { FormEvent, JSX } from "react";
import { FormFieldWithLabel } from "@/components/FormFieldWithLabel.tsx";

export function DdnsProfileForm(props: {
  values: {
    profile_name: string;
    connected_service_id: string;
    dns_records: string;
    allowed_user_agent: string;
    ipv4_enabled: boolean;
    ipv6_enabled: boolean;
  };
  error: string;
  connectedServices: { id: string; service_label: string; service_type: string }[];
  submitLabel: string;
  pending: boolean;
  alert: JSX.Element | null;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const { values, connectedServices } = props;
  const noServices = connectedServices.length === 0;
  return (
    <form onSubmit={props.onSubmit} method="POST" className="flex flex-col gap-6 max-w-2xl">
      {props.alert}
      {props.error && (
        <div role="alert" className="text-red-600">
          <h3>Validation Error:</h3>
          <pre className="whitespace-pre-wrap">{props.error}</pre>
        </div>
      )}
      <FormFieldWithLabel label="Profile Name" forId="profile_name">
        <span className="text-sm text-gray-500 pl-1">(e.g., "Home Network", "Office DDNS")</span>
        <input
          type="text"
          name="profile_name"
          id="profile_name"
          defaultValue={values.profile_name}
          required
        />
      </FormFieldWithLabel>

      <FormFieldWithLabel label="Connected Service" forId="connected_service_id">
        <span className="text-sm text-gray-500 pl-1">(select which Cloudflare account to use)</span>
        <select
          name="connected_service_id"
          id="connected_service_id"
          defaultValue={values.connected_service_id}
          required
          disabled={noServices}
        >
          <option value="">-- Select Service --</option>
          {connectedServices.map((service) => (
            <option key={service.id} value={service.id}>
              {service.service_label} ({service.service_type})
            </option>
          ))}
        </select>
      </FormFieldWithLabel>

      <FormFieldWithLabel label="DNS Records (JSON)" forId="dns_records">
        <span className="text-sm text-gray-500 pl-1">
          Array of objects with "record_name" and "zone_id"
        </span>
        <textarea
          name="dns_records"
          id="dns_records"
          rows={10}
          required
          spellCheck={false}
          className="font-mono text-sm border border-gray-300 shadow-inner p-2 rounded"
          defaultValue={values.dns_records}
        />
      </FormFieldWithLabel>

      <FormFieldWithLabel label="Allowed User Agent (Optional)" forId="allowed_user_agent">
        <span className="text-sm text-gray-500 pl-1">(leave empty to allow any user agent)</span>
        <input
          type="text"
          name="allowed_user_agent"
          id="allowed_user_agent"
          defaultValue={values.allowed_user_agent}
          placeholder="Synology DDNS Updater/72806 support@synology.com"
        />
      </FormFieldWithLabel>

      <FormFieldWithLabel label="Enable IPv4 Updates" forId="ipv4_enabled" inline>
        <input
          type="checkbox"
          name="ipv4_enabled"
          id="ipv4_enabled"
          defaultChecked={values.ipv4_enabled}
        />
      </FormFieldWithLabel>

      <FormFieldWithLabel label="Enable IPv6 Updates" forId="ipv6_enabled" inline>
        <input
          type="checkbox"
          name="ipv6_enabled"
          id="ipv6_enabled"
          defaultChecked={values.ipv6_enabled}
        />
      </FormFieldWithLabel>

      <button type="submit" className="primary-btn" disabled={props.pending || noServices}>
        {props.submitLabel}
      </button>
    </form>
  );
}

export function ddnsEndpoint(origin: string, id: string, ipv4: boolean, ipv6: boolean) {
  const query = [ipv4 && "ipv4=<your_ipv4>", ipv6 && "ipv6=<your_ipv6>"].filter(Boolean).join("&");
  return `${origin}/ddns/${id}?${query}`;
}
