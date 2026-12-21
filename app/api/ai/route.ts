import { NextRequest, NextResponse } from "next/server";
import { upstreamHeaders } from "@/lib/upstream";
import { KNOWLEDGE_BASE, withTotalPages } from "@/lib/ragCorpus";
import { withAnalytics } from "@/lib/analytics/server";

async function handlePOST(request: NextRequest) {
  try {
    const body = await request.json();

    const modelUrl = process.env.ADVISORY_MODEL_URL;
    if (!modelUrl) {
      return NextResponse.json({
        success: true,
        advisory_summary:
          "RAG Advisory Model URL is not configured. Please set ADVISORY_MODEL_URL in your environment variables.",
      });
    }

    const response = await fetch(`${modelUrl.replace(/\/$/, "")}/api/advisory`, {
      method: "POST",
      headers: upstreamHeaders(),
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      let detail: unknown = null;
      try {
        const raw = await response.text();
        detail = raw ? JSON.parse(raw) : null;
      } catch {
        detail = null;
      }
      console.error(
        `RAG Model Error: ${response.status} ${response.statusText}`,
        JSON.stringify(detail, null, 2),
      );
      return NextResponse.json(
        {
          error: `Failed to query RAG model: ${response.statusText}`,
          detail,
        },
        { status: response.status },
      );
    }

    const data = await response.json();
    return NextResponse.json({
      success: true,
      advisory_summary:
        data.advisory_summary ??
        data.advisory ??
        data.text ??
        JSON.stringify(data),
      irrigation_insight: data.irrigation_insight ?? null,
      translated: data.translated ?? false,
      language: data.language ?? "en",
      sources: withTotalPages(data.sources),
      knowledge_base: data.knowledge_base ?? KNOWLEDGE_BASE,
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    console.error("Error in POST /api/ai:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 },
    );
  }
}

export const POST = withAnalytics(handlePOST);
