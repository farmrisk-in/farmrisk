/**
 * Size of the RAG library, for the "Retrieved Sources" dialogs.
 *
 * The RAG server adds `total_pages` to each source and a `knowledge_base`
 * summary itself. This copy fills them in when the server has not (an older
 * deploy), so the dialogs show the numbers either way.
 *
 * lib/data/corpus_stats.json is a copy of farmrisk-rag/config/corpus_stats.json.
 * After adding documents, rerun farmrisk-rag/pipeline/corpus_stats.py and copy
 * the file here again.
 */
import stats from "@/lib/data/corpus_stats.json";

type Doc = { total_pages: number; chunks?: number };
const byDocument = stats.by_document as Record<string, Doc>;

export const KNOWLEDGE_BASE = {
  documents: stats.documents,
  pages: stats.pages,
  chunks: stats.chunks,
};

type Source = { source?: string; total_pages?: number | null } & Record<string, unknown>;

/** Add `total_pages` to each source that lacks it. */
export function withTotalPages<T extends Source>(sources: T[] | undefined | null): T[] {
  if (!Array.isArray(sources)) return [];
  return sources.map((s) => {
    if (typeof s?.total_pages === "number" || !s?.source) return s;
    const doc = byDocument[s.source];
    return doc ? { ...s, total_pages: doc.total_pages } : s;
  });
}
