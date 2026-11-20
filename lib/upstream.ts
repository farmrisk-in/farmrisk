// Headers for server-side calls to the Hugging Face model services.
// When UPSTREAM_API_KEY is set (here and on the HF Space), the services reject
// requests that don't carry it, so they can't be called directly to bypass
// this app's rate limits. Unset, it changes nothing.
//
// It also forwards the analytics request/user ids (when present) so a single
// user action can be followed from the app through Vercel to the HF Spaces.
import { getRequestContext } from "@/lib/analytics/context";

export function upstreamHeaders(): Record<string, string> {
  const key = process.env.UPSTREAM_API_KEY;
  const ctx = getRequestContext();
  return {
    "Content-Type": "application/json",
    ...(key ? { "X-Api-Key": key } : {}),
    ...(ctx?.requestId ? { "X-Request-Id": ctx.requestId } : {}),
    ...(ctx?.distinctId ? { "X-Distinct-Id": ctx.distinctId } : {}),
    ...(ctx?.client ? { "X-Client": ctx.client } : {}),
  };
}
