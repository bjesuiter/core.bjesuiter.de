import { isRequestAuthenticated } from "@/utils/auth";

// Share the lookup between Start's document middleware and SSR loaders.
const sessions = new WeakMap<Request, ReturnType<typeof isRequestAuthenticated>>();
export function authenticate(request: Request) {
  let result = sessions.get(request);
  if (!result) {
    result = isRequestAuthenticated(request);
    sessions.set(request, result);
  }
  return result;
}
