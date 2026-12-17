"use client";

import { useId } from "react";
import { estimateEarnings, inr, parseQty, type MandiReport, type PriceUnit } from "@/lib/mandi";
import { fill, priceIn, unitShort, type MandiT } from "./format";
import { MarketWarnings } from "./MarketWarnings";
import { RangeTiles } from "./RangeTiles";

interface Props {
  t: MandiT;
  report: MandiReport;
  unit: PriceUnit;
  place: string;
  qty: string;
  onQty: (value: string) => void;
}

/** Where the best price is, plus "what will my harvest fetch?". */
export function BestMarketCard({ t, report, unit, place, qty, onQty }: Props) {
  const qtyId = useId();
  const best = report.best;
  if (!best) return null;

  const amount = parseQty(qty);
  const earn = estimateEarnings(amount, unit, best);
  const unitWord = unit === "20kg" ? t.earnUnit20kg : t.earnUnitQuintal;
  const elsewhere = report.betterElsewhere;

  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-2xl bg-emerald-800 p-5 text-white shadow-sm sm:p-6 dark:bg-emerald-900">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-emerald-100/90">
        {fill(t.bestTitle, { place })}
      </h3>

      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <div className="text-2xl font-bold leading-tight">{best.label ?? best.market}</div>
          <div className="mt-0.5 text-sm text-emerald-100/90">{best.district}</div>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold tabular-nums">₹{priceIn(unit, best.modal)}</div>
          <div className="text-xs text-emerald-100/90">{unitShort(t, unit)}</div>
        </div>
      </div>

      <div>
        <RangeTiles t={t} unit={unit} price={best} tone="onGreen" />
        <p className="mt-2.5 text-[13px] leading-snug text-emerald-50/90">{t.bestNote}</p>
        <MarketWarnings market={best} t={t} onGreen />
      </div>

      {elsewhere && (
        <p className="rounded-xl bg-white/10 px-3 py-2.5 text-sm leading-snug">
          {fill(t.betterElsewhere, {
            market: elsewhere.market.label ?? elsewhere.market.market,
            district: elsewhere.market.district,
            extra: priceIn(unit, elsewhere.extra),
            unit: unitShort(t, unit),
          })}
        </p>
      )}

      <div className="border-t border-white/20 pt-4">
        <h4 className="text-sm font-semibold">{t.earnTitle}</h4>
        <label htmlFor={qtyId} className="mt-2 block text-sm text-emerald-100/90">
          {fill(t.earnQty, { unit: unitWord })}
        </label>
        <input
          id={qtyId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={qty}
          onChange={(e) => onQty(e.target.value)}
          className="mt-1.5 h-12 w-40 rounded-xl border-0 bg-white px-3.5 text-xl font-semibold tabular-nums text-neutral-900 outline-none focus-visible:ring-2 focus-visible:ring-white/70"
        />
        <div className="mt-3" aria-live="polite">
          {amount > 0 ? (
            <>
              <div className="text-sm text-emerald-100/90">{fill(t.earnAt, { market: best.label ?? best.market })}</div>
              <div className="text-3xl font-bold tabular-nums">₹{inr(earn.atModal)}</div>
              <div className="mt-1 text-sm text-emerald-50/90 tabular-nums">
                {t.earnAtMin} ₹{inr(earn.atMin)} · {t.earnAtMax} ₹{inr(earn.atMax)}
              </div>
            </>
          ) : (
            <div className="text-sm text-emerald-100/90">{t.earnEmpty}</div>
          )}
        </div>
        <p className="mt-2 text-xs text-emerald-100/80">{t.earnNote}</p>
      </div>
    </section>
  );
}
