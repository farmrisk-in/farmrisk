"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import type { TranslationType } from "@/constants/content";
import type { MandiReport, MarketTag, PriceUnit } from "@/lib/mandi";
import { fill, shortDate, type MandiT } from "./format";
import { MarketWarnings } from "./MarketWarnings";
import { RangeTiles } from "./RangeTiles";

const PAGE = 6;

const TAG_STYLE: Record<MarketTag, string> = {
  highest: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
  lowest: "bg-muted text-muted-foreground",
  yourDistrict: "bg-sky-500/10 text-sky-800 dark:text-sky-300",
};

type Sort = "price" | "district";

export function MarketList({
  t,
  dates,
  report,
  unit,
  hasDistrict,
}: {
  t: MandiT;
  dates: TranslationType["dates"];
  report: MandiReport;
  unit: PriceUnit;
  hasDistrict: boolean;
}) {
  const [sort, setSort] = useState<Sort>("price");
  const [shown, setShown] = useState(PAGE);

  const list = useMemo(() => {
    if (sort === "price" || !hasDistrict) return report.markets;
    // Array.prototype.sort is stable, so price order is kept inside each group.
    return [...report.markets].sort((a, b) => Number(b.inDistrict) - Number(a.inDistrict));
  }, [report.markets, sort, hasDistrict]);

  const tagText = (tag: MarketTag) =>
    tag === "highest" ? t.tagHighest : tag === "lowest" ? t.tagLowest : t.tagDistrict;

  const segment = (value: Sort, label: string) => (
    <button
      type="button"
      aria-pressed={sort === value}
      onClick={() => setSort(value)}
      className={cn(
        "h-9 cursor-pointer rounded-full px-3.5 text-sm font-semibold transition-colors",
        sort === value ? "bg-emerald-700 text-white" : "text-foreground/80 hover:bg-background",
      )}
    >
      {label}
    </button>
  );

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-foreground">{t.compareTitle}</h3>
        {hasDistrict && (
          <div role="group" aria-label={t.sortGroup} className="flex rounded-full bg-muted p-1">
            {segment("price", t.sortPrice)}
            {segment("district", t.sortDistrict)}
          </div>
        )}
      </div>

      <ul className="mt-2 flex flex-col">
        {list.slice(0, shown).map((m) => (
          <li
            key={`${m.district}|${m.market}`}
            className="grid gap-x-8 gap-y-3 border-t border-border py-4 first:border-t-0 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:items-center"
          >
            <div className="min-w-0">
              <div className="text-base font-semibold text-foreground">{m.market}</div>
              <div className="mt-0.5 text-sm text-muted-foreground">
                {m.district}
                {!m.isLatest && <> · {fill(t.reportedOn, { date: shortDate(m.date, dates) })}</>}
              </div>
              {m.tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {m.tags.map((tag) => (
                    <span key={tag} className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", TAG_STYLE[tag])}>
                      {tagText(tag)}
                    </span>
                  ))}
                </div>
              )}
              {m.varieties.length > 1 && (
                <div className="mt-2 text-xs text-muted-foreground">
                  {fill(t.varieties, { list: m.varieties.join(", ") })}
                </div>
              )}
              <MarketWarnings market={m} t={t} />
            </div>
            <RangeTiles t={t} unit={unit} price={m} size="sm" />
          </li>
        ))}
      </ul>

      {shown < list.length && (
        <button
          type="button"
          onClick={() => setShown((n) => n + PAGE)}
          className="mt-2 h-11 w-full cursor-pointer rounded-xl border border-border text-sm font-semibold text-emerald-700 hover:bg-muted dark:text-emerald-400"
        >
          {fill(t.showMore, { count: list.length - shown })}
        </button>
      )}
    </section>
  );
}
