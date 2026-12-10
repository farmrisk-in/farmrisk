"use client";

import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import type { TranslationType } from "@/constants/content";
import { cn } from "@/lib/utils";
import { inr, MANDI_CONFIG, toUnit, type MandiReport, type PriceUnit } from "@/lib/mandi";
import { Sparkline } from "./Sparkline";
import { fill, priceIn, shortDate, unitShort, type MandiT } from "./format";

interface Props {
  t: MandiT;
  dates: TranslationType["dates"];
  report: MandiReport;
  unit: PriceUnit;
  place: string;
}

/** The one number a farmer came for, what changed, and the last two weeks. */
export function PriceCard({ t, dates, report, unit, place }: Props) {
  const { change, trend } = report;
  const when = change
    ? change.isYesterday
      ? t.whenYesterday
      : shortDate(change.fromDate, dates)
    : "";
  const amount = change ? priceIn(unit, Math.abs(change.diff)) : "";

  const pill = !change
    ? null
    : change.direction === "up"
      ? { text: fill(t.changeUp, { amount, when }), Icon: ArrowUp, cls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" }
      : change.direction === "down"
        ? { text: fill(t.changeDown, { amount, when }), Icon: ArrowDown, cls: "bg-amber-500/10 text-amber-800 dark:text-amber-300" }
        : { text: fill(t.changeFlat, { when }), Icon: Minus, cls: "bg-muted text-muted-foreground" };

  let trendText = "";
  let trendLabel = "";
  if (trend) {
    const days = trend.spanDays;
    const diff = priceIn(unit, Math.abs(trend.diff));
    trendText =
      trend.direction === "up"
        ? fill(t.trendUp, { amount: diff, days })
        : trend.direction === "down"
          ? fill(t.trendDown, { amount: diff, days })
          : fill(t.trendFlat, { days });
    const extra = trend.low
      ? fill(t.trendLow, { date: shortDate(trend.low.date, dates), price: priceIn(unit, trend.low.value) })
      : trend.high
        ? fill(t.trendHigh, { date: shortDate(trend.high.date, dates), price: priceIn(unit, trend.high.value) })
        : "";
    if (extra) trendText += " " + extra;
    trendLabel = fill(t.trendAria, {
      crop: report.commodity,
      unit: unitShort(t, unit),
      days,
      from: priceIn(unit, trend.first.value),
      to: priceIn(unit, trend.last.value),
    });
  }

  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <div>
        <h3 className="text-sm font-semibold text-foreground">{t.modalTitle}</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {t.modalHint} · {fill(t.modalBasis, { place })}
        </p>
      </div>

      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-5xl font-bold leading-none tracking-tight text-emerald-700 tabular-nums dark:text-emerald-400">
          ₹{inr(toUnit(report.modal, unit))}
        </span>
        <span className="text-base text-foreground/80">{unitShort(t, unit)}</span>
      </div>

      {pill && (
        <div className={cn("inline-flex w-fit items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold", pill.cls)}>
          <pill.Icon className="size-4" aria-hidden />
          {pill.text}
        </div>
      )}

      <div className="border-t border-border pt-4">
        <h3 className="text-sm font-semibold text-foreground">
          {fill(t.trendTitle, { days: trend ? trend.spanDays : MANDI_CONFIG.trendDays })}
        </h3>
        {trend ? (
          <>
            <p className="mt-1 text-sm leading-relaxed text-foreground">{trendText}</p>
            <div className="mt-3">
              <Sparkline points={trend.points} low={trend.low} label={trendLabel} />
            </div>
            <div className="mt-1.5 flex justify-between gap-2 text-xs text-muted-foreground tabular-nums">
              <span>
                {shortDate(trend.first.date, dates)} · ₹{priceIn(unit, trend.first.value)}
              </span>
              <span>
                {shortDate(trend.last.date, dates)} · ₹{priceIn(unit, trend.last.value)}
              </span>
            </div>
          </>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">{t.trendNotEnough}</p>
        )}
      </div>
    </section>
  );
}
