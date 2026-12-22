import { renderToReadableStream } from "react-dom/server";
import { Sidebar } from "@/islands/layout/Sidebar";
import { isRequestAuthenticated } from "@/utils/auth";
import { redirectToLogin } from "@/utils/routing";
import type { Page, CoreSvcContext } from "@/lib/page";

export async function serve(
  page: Page,
  req: Request,
  params: Record<string, string>,
  protectedPage = true,
) {
  try {
    return await renderPage(page, req, params, protectedPage);
  } catch (error) {
    if (error instanceof Response) return error;
    if (process.env.STAGE === "local") throw error;
    // Drizzle errors can include the SQL statement and its parameter values.
    console.error("Request failed", req.method, "[redacted]");
    return new Response("Internal Server Error", { status: 500 });
  }
}

async function renderPage(
  page: Page,
  req: Request,
  params: Record<string, string>,
  protectedPage: boolean,
) {
  const url = new URL(req.url);
  let auth: Awaited<CoreSvcContext["authPromise"]> = {
    type: "response",
    response: redirectToLogin(),
  };
  if (protectedPage) {
    const result = await isRequestAuthenticated(req);
    if (result.isErr()) return auth.response;
    auth = { type: "data", ...result.value };
  }
  const state: CoreSvcContext = { authPromise: Promise.resolve(auth) };
  const content = await page({ req, url, params, state });
  if (content instanceof Response) return content;
  const stream = await renderToReadableStream(
    <html>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>{state.tabTitle ?? "coresvc"}</title>
        <link rel="stylesheet" href="/styles.css" />
      </head>
      <body className="bg-teal-100">
        {protectedPage ? (
          <div className="accent-teal-700 text-teal-700 bg-teal-100 h-[100dvh] grid grid-cols-[min-content_1fr] relative">
            <div id="navigation">
              <Sidebar open url={url} toggle={() => {}} />
            </div>
            <main className="overflow-auto h-full bg-white pt-2.5 pr-4 mt-2 rounded-tl-md border-l border-t border-teal-400 transition-all duration-300 ease-in-out pl-4">
              {content}
            </main>
          </div>
        ) : (
          content
        )}
        <script src="/controls.js" defer />
      </body>
    </html>,
  );
  return new Response(stream, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "private, no-store",
    },
  });
}
