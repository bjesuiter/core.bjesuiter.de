import { SessionFrontend } from "./db/schemas/sessions.table.ts";
import { UserFrontend } from "./db/schemas/users.table.ts";

export interface CoreSvcContext {
  authPromise: Promise<
    | { type: "response"; response: Response }
    | {
        type: "data";
        session: SessionFrontend;
        user: UserFrontend;
      }
  >;

  /**
   * Can be used to set the title of the tab in the browser.
   */
  tabTitle?: string;
}

export interface PageContext {
  req: Request;
  url: URL;
  params: Record<string, string>;
  state: CoreSvcContext;
}
export type Page = (
  ctx: PageContext,
) => React.ReactNode | Response | Promise<React.ReactNode | Response>;
type Handler = (ctx: PageContext) => Promise<Response>;
export const define = {
  page: (page: Page) => page,
  handlers: <T extends Handler | { POST: Handler }>(handlers: T) => handlers,
};
