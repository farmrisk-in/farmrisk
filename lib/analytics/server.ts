import { after, type NextRequest } from "next/server";
import { runWithRequestContext } from "./context";

/**
 * Server-side API analytics (PostHog). No SDK: one small HTTP call per request,
 * sent after the response via `after()`, so it never slows or breaks a route.
 * Does nothing unless a PostHog key is configured.
 *
 * Privacy: only route, status, timings and request ids are sent. Never bodies,
 * query strings, names, phone numbers or coordinates.
 */
const KEY =
  process.env.POSTHOG_KEY || process.env.NEXT_PUBLIC_POSTHOG_KEY || "";
const HOST = (
  process.env.POSTHOG_HOST ||
  process.env.NEXT_PUBLIC_POSTHOG_HOST ||
  "https://eu.i.posthog.com"
).replace(/\/$/, "");

export const analyticsEnabled = KEY.length > 0;

export function sendServerEvent(
  event: string,
  distinctId: string | undefined,
  properties: Record<string, unknown>,
  waitUntil?: (p: Promise<unknown>) => void,
): void {
  if (!analyticsEnabled) return;
  try {
    const props: Record<string, unknown> = {
      service: "farmrisk-web",
      region: process.env.VERCEL_REGION,
      ...properties,
    };
    if (!distinctId) props["$process_person_profile"] = false;
    const send = () =>
      fetch(`${HOST}/capture/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: KEY,
          event,
          distinct_id: distinctId || "server:farmrisk-web",
          properties: props,
          timestamp: new Date().toISOString(),
        }),
      }).catch(() => undefined);

    if (waitUntil) {
      waitUntil(send());
      return;
    }
    try {
      after(send);
    } catch {
      void send(); // outside a request scope: fire and forget
    }
  } catch {
    // analytics must never throw
  }
}

type RouteHandler = (
  request: NextRequest,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ctx?: any,
) => Promise<Response> | Response;

/** Wrap a route handler: records route, status, duration and request id. */
export function withAnalytics(handler: RouteHandler): RouteHandler {
  return async (request, ctx) => {
    if (!analyticsEnabled) return handler(request, ctx);

    const start = performance.now();
    const requestId =
      request.headers.get("x-request-id") ||
      crypto.randomUUID().replace(/-/g, "").slice(0, 16);
    const distinctId = request.headers.get("x-distinct-id") || undefined;
    const client = request.headers.get("x-client") || "unknown";

    let status = 500;
    let errorType: string | undefined;
    try {
      const response = await runWithRequestContext(
        { requestId, distinctId, client },
        () => handler(request, ctx),
      );
      status = response.status;
      try {
        response.headers.set("x-request-id", requestId);
      } catch {
        // immutable headers: ignore
      }
      return response;
    } catch (err) {
      errorType = err instanceof Error ? err.name : "Error";
      throw err;
    } finally {
      sendServerEvent("api_request", distinctId, {
        route: new URL(request.url).pathname,
        method: request.method,
        status,
        ok: status < 400,
        duration_ms: Math.round((performance.now() - start) * 10) / 10,
        request_id: requestId,
        client,
        app_version: request.headers.get("x-app-version") || undefined,
        error_type: errorType,
      });
    }
  };
}
