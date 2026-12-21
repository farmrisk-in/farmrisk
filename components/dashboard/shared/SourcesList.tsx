"use client";

import { useLanguage } from "@/hooks/useLanguage";

/** One retrieved RAG chunk, as the advisory / pest APIs return it. */
export interface RagSource {
  source?: string;
  page?: number | string;
  total_pages?: number | null;
}

/** Size of the whole indexed library (from the RAG server's corpus stats). */
export interface KnowledgeBase {
  documents: number;
  pages: number;
  chunks?: number;
}

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => (k in v ? String(v[k]) : ""));

/**
 * The list inside the "Retrieved Sources" dialogs: one row per document with
 * the pages that were used and how long that document is, then the size of the
 * whole library underneath.
 */
export function SourcesList({
  sources,
  knowledgeBase,
}: {
  sources: RagSource[];
  knowledgeBase?: KnowledgeBase | null;
}) {
  const { t } = useLanguage();
  const d = t.dashboard;

  const docs = new Map<string, { pages: Set<string>; total: number | null }>();
  for (const s of sources) {
    const name = s.source || d.icarGuideline;
    const doc = docs.get(name) ?? { pages: new Set<string>(), total: null };
    if (s.page !== undefined && s.page !== null && s.page !== "") doc.pages.add(String(s.page));
    if (typeof s.total_pages === "number") doc.total = s.total_pages;
    docs.set(name, doc);
  }

  const pagesLabel = (pages: Set<string>, total: number | null) => {
    const list = [...pages].sort((a, b) => Number(a) - Number(b) || a.localeCompare(b)).join(", ");
    if (!list) return total ? fill(d.sourceTotalPages, { total: total.toLocaleString() }) : "";
    return total
      ? fill(d.sourcePagesOf, { pages: list, total: total.toLocaleString() })
      : fill(d.sourcePages, { pages: list });
  };

  return (
    <>
      <div className="flex-1 overflow-y-auto space-y-2 pr-2 scrollbar-thin scrollbar-thumb-emerald-500/20 scrollbar-track-transparent">
        {[...docs.entries()].map(([name, doc]) => {
          const label = pagesLabel(doc.pages, doc.total);
          return (
            <div
              key={name}
              className="p-3 rounded-lg border border-border bg-emerald-50/5 dark:bg-emerald-950/5 hover:border-emerald-500/20 transition-all text-xs text-foreground/85 flex items-start gap-2"
            >
              <span className="text-emerald-500">📄</span>
              <div className="min-w-0">
                <div className="font-mono break-all">{name}</div>
                {label && <div className="mt-0.5 text-[11px] text-muted-foreground">{label}</div>}
              </div>
            </div>
          );
        })}
      </div>
      {knowledgeBase && knowledgeBase.documents > 0 && (
        <p className="mt-4 border-t border-border pt-3 text-[11px] text-muted-foreground">
          {fill(d.knowledgeBase, {
            documents: knowledgeBase.documents.toLocaleString(),
            pages: knowledgeBase.pages.toLocaleString(),
          })}
        </p>
      )}
    </>
  );
}
