import { Card } from "@/components/Card.tsx";
import { NavButton } from "@/components/NavButton.tsx";
import { Toolbar } from "@/components/Toolbar.tsx";
import { ddnsEndpoint } from "./DdnsProfileForm.tsx";

export function DdnsProfileCreated(props: {
  title: string;
  profile: {
    input: {
      profile_name: string;
      dns_records: { record_name: string }[];
      ipv4_enabled: boolean;
      ipv6_enabled: boolean;
    };
    profileId: string;
    ddnsUsername: string;
    ddnsPassword: string;
    origin: string;
  };
  reset: () => void;
}) {
  const { input, profileId, ddnsUsername, ddnsPassword, origin } = props.profile;
  return (
    <Card className="flex flex-col gap-4 mx-auto w-125">
      <Toolbar
        title={props.title}
        actionsSlotLeft={<NavButton href="/ddns-profiles">Back to List</NavButton>}
        actionsSlotRight={
          <NavButton onClick={props.reset} href="/ddns-profiles/add">
            Add Another
          </NavButton>
        }
      />

      <div className="flex flex-col gap-2">
        <h3 className="font-bold">Profile Details:</h3>
        <ul className="list-disc list-inside">
          <li>Profile Name: {input.profile_name}</li>
          <li>Profile ID: {profileId}</li>
          <li>DNS Records: {input.dns_records.map((r) => r.record_name).join(", ")}</li>
        </ul>
      </div>

      <div className="flex flex-col gap-2 p-4 bg-yellow-50 border border-yellow-300 rounded">
        <h3 className="font-bold text-yellow-800">
          ⚠️ Save these credentials - they won't be shown again!
        </h3>
        <div className="font-mono text-sm">
          <div>
            <strong>Username:</strong> {ddnsUsername}
          </div>
          <div>
            <strong>Password:</strong> {ddnsPassword}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2 p-4 bg-blue-50 border border-blue-300 rounded">
        <h3 className="font-bold">DDNS Update Endpoint:</h3>
        <code className="text-sm break-all">
          POST {ddnsEndpoint(origin, profileId, input.ipv4_enabled, input.ipv6_enabled)}
        </code>
        <p className="text-sm text-gray-600">Use Basic Auth with the credentials above</p>
      </div>
    </Card>
  );
}
