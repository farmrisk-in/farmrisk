import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Per-request analytics context for server route handlers. `withAnalytics`
 * fills it in; `upstreamHeaders()` reads it so the request id and user id are
 * forwarded to the Hugging Face backends (one id follows a tap end to end).
 */
export interface RequestContext {
  requestId: string;
  distinctId?: string;
  client?: string;
}

const storage = new AsyncLocalStorage<RequestContext>();

export function runWithRequestContext<T>(ctx: RequestContext, fn: () => T): T {
  return storage.run(ctx, fn);
}

export function getRequestContext(): RequestContext | undefined {
  return storage.getStore();
}
