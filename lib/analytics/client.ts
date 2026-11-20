"use client";

import posthog from "posthog-js";

/**
 * Browser analytics (PostHog). Does nothing unless NEXT_PUBLIC_POSTHOG_KEY is
 * set. Events go through the same-origin `/ingest` rewrite (see next.config.ts)
 * so ad blockers don't drop them.
 *
 * Privacy: never pass names, phone numbers, request bodies or exact coordinates
 * to track(). Users are identified by their Supabase user id only.
 */
// NEXT_PUBLIC_POSTHOG_KEY is filled from POSTHOG_KEY in next.config.ts.
const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY ?? "";
const UI_HOST = "https://eu.posthog.com";

let started = false;

export function analyticsEnabled(): boolean {
  return KEY.length > 0;
}

export function initAnalytics(): void {
  if (started || !analyticsEnabled() || typeof window === "undefined") return;
  try {
    posthog.init(KEY, {
      api_host: "/ingest",
      ui_host: UI_HOST,
      person_profiles: "identified_only",
      // The dashboard is a single page driven by state, not URLs, so page views
      // are sent explicitly via track("page_viewed") from NavigationProvider.
      capture_pageview: false,
      capture_pageleave: false,
      autocapture: false,
      disable_session_recording: true,
      respect_dnt: true,
      persistence: "localStorage+cookie",
    });
    started = true;
    installFetchTracking();
  } catch {
    // analytics must never break the app
  }
}

export function track(
  event: string,
  properties?: Record<string, unknown>,
): void {
  if (!started) return;
  try {
    posthog.capture(event, properties);
  } catch {
    // ignore
  }
}

export function identifyUser(
  userId: string,
  properties?: Record<string, unknown>,
): void {
  if (!started) return;
  try {
    posthog.identify(userId, properties);
  } catch {
    // ignore
  }
}

export function resetAnalytics(): void {
  if (!started) return;
  try {
    posthog.reset();
  } catch {
    // ignore
  }
}

function newRequestId(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 16);
}

let fetchPatched = false;

/**
 * Time every same-origin `/api/*` call made from the browser and tag it with a
 * request id (also sent to the server so both sides can be joined). This is the
 * time the user really waits, including network.
 */
function installFetchTracking(): void {
  if (fetchPatched || typeof window === "undefined") return;
  fetchPatched = true;
  const originalFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    let path = "";
    try {
      const raw =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      const url = new URL(raw, window.location.origin);
      if (url.origin === window.location.origin && url.pathname.startsWith("/api/")) {
        path = url.pathname;
      }
    } catch {
      path = "";
    }
    if (!path) return originalFetch(input, init);

    const requestId = newRequestId();
    let patchedInit: RequestInit | undefined = init;
    let patchedInput: RequestInfo | URL = input;
    try {
      const headers = new Headers(
        init?.headers ?? (input instanceof Request ? input.headers : undefined),
      );
      headers.set("x-request-id", requestId);
      headers.set("x-client", "web");
      try {
        headers.set("x-distinct-id", posthog.get_distinct_id());
      } catch {
        // ignore
      }
      if (input instanceof Request) {
        patchedInput = new Request(input, { ...init, headers });
        patchedInit = undefined;
      } else {
        patchedInit = { ...init, headers };
      }
    } catch {
      patchedInput = input;
      patchedInit = init;
    }

    const start = performance.now();
    try {
      const res = await originalFetch(patchedInput, patchedInit);
      track("api_call", {
        route: path,
        status: res.status,
        ok: res.ok,
        duration_ms: Math.round(performance.now() - start),
        request_id: requestId,
      });
      return res;
    } catch (err) {
      track("api_call", {
        route: path,
        status: 0,
        ok: false,
        duration_ms: Math.round(performance.now() - start),
        request_id: requestId,
        error_type: err instanceof Error ? err.name : "Error",
      });
      throw err;
    }
  };
}
