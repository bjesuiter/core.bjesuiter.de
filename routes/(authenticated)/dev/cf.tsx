import { getCfApiClient } from "../../../lib/cloudflare/cf_api_client.ts";
import { define } from "../../../lib/page.ts";

// stub page to test import performance of cf_api_client
export default define.page(() => {
  getCfApiClient();
  return (
    <div>
      <h1>Hello, world!</h1>
    </div>
  );
});
