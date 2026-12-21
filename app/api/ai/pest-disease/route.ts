import { NextRequest, NextResponse } from "next/server";
import { upstreamHeaders } from "@/lib/upstream";
import { KNOWLEDGE_BASE, withTotalPages } from "@/lib/ragCorpus";
import { withAnalytics } from "@/lib/analytics/server";

/**
 * POST /api/ai/pest-disease
 *
 * Proxies the crop-specific Pest & Disease card request to the RAG backend
 * (`/api/advisory/pest-card`). The backend decides the deterministic risk
 * band and retrieves crop-filtered ICAR knowledge; this route only forwards
 * the full advisory payload and returns the structured card.
 */
async function handlePOST(request: NextRequest) {
  try {
    const body = await request.json();

    const modelUrl = process.env.ADVISORY_MODEL_URL;
    if (!modelUrl) {
      return NextResponse.json({
        success: true,
        risk: "LOW",
        summary:
          "RAG Advisory Model URL is not configured. Please set ADVISORY_MODEL_URL in your environment variables.",
        potential: [],
        actions: [],
        score: 0,
        driver: "no backend configured",
        potential_sources: [],
        sources: [],
      });
    }

    const response = await fetch(
      `${modelUrl.replace(/\/$/, "")}/api/advisory/pest-card`,
      {
        method: "POST",
        headers: upstreamHeaders(),
        body: JSON.stringify(body),
      },
    );

    if (!response.ok) {
      let detail: unknown = null;
      try {
        const raw = await response.text();
        detail = raw ? JSON.parse(raw) : null;
      } catch {
        detail = null;
      }
      console.error(
        `Pest card model error: ${response.status} ${response.statusText}`,
        JSON.stringify(detail, null, 2),
      );
      return NextResponse.json(
        {
          error: `Failed to query pest card model: ${response.statusText}`,
          detail,
        },
        { status: response.status },
      );
    }

    const data = await response.json();
    return NextResponse.json({
      success: true,
      ...data,
      sources: withTotalPages(data?.sources),
      potential_sources: withTotalPages(data?.potential_sources),
      knowledge_base: data?.knowledge_base ?? KNOWLEDGE_BASE,
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    console.error("Error in POST /api/ai/pest-disease:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 },
    );
  }
}

export const POST = withAnalytics(handlePOST);
