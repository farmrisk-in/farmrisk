"use client";

import { useId, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { useLanguage } from "@/hooks/useLanguage";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/formatDate";
import { STATES, type PriceUnit } from "@/lib/mandi";
import { BestMarketCard } from "./mandi/BestMarketCard";
import { FullReport } from "./mandi/FullReport";
import { MarketList } from "./mandi/MarketList";
import { ErrorPanel, LoadingSkeleton, NoDataPanel, Notice, PickStatePanel } from "./mandi/Notices";
import { PriceCard } from "./mandi/PriceCard";
import { fill } from "./mandi/format";
import { useMandiSelection } from "./mandi/useMandiSelection";

const SELECT_CLASS =
  "h-11 w-full min-w-0 cursor-pointer rounded-xl border border-border bg-card px-3 text-[15px] font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:cursor-not-allowed disabled:opacity-50";

function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

/**
 * Mandi Price (post-harvest).
 *
 * Reads top to bottom the way a farmer asks the questions: what is my crop
 * fetching, is that going up or down, where should I sell, what will I get.
 * The raw table is there, but folded away.
 */
export function MandiPrice() {
  const { t: all } = useLanguage();
  const t = all.mandi;
  const dates = all.dates;
  const sel = useMandiSelection();
  const { report, unit } = sel;

  const place = report?.scope === "district" ? sel.district : sel.state;
  const hasData = !!report;

  const unitButton = (value: PriceUnit, label: string) => (
    <button
      type="button"
      aria-pressed={unit === value}
      onClick={() => sel.chooseUnit(value)}
      className={cn(
        "h-9 cursor-pointer rounded-full px-4 text-sm font-semibold transition-colors",
        unit === value ? "bg-emerald-700 text-white" : "text-foreground/80 hover:bg-background",
      )}
    >
      {label}
    </button>
  );

  let body: ReactNode;
  if (!sel.state) {
    body = <PickStatePanel t={t} />;
  } else if (sel.loading) {
    body = <LoadingSkeleton label={t.loading} />;
  } else if (sel.error) {
    body = <ErrorPanel t={t} onRetry={() => void sel.refetch()} />;
  } else if (!sel.rows.length) {
    body = <NoDataPanel title={fill(t.noStateData, { state: sel.state })} body="" />;
  } else if (!report) {
    body = (
      <NoDataPanel
        title={fill(t.noDataTitle, { crop: sel.commodity })}
        body={fill(t.noDataBody, { crop: sel.commodity, state: sel.state })}
      />
    );
  } else {
    body = (
      <>
        {report.isStale && (
          <Notice title={fill(t.staleTitle, { days: report.ageDays })}>
            {fill(t.staleBody, { crop: report.commodity, date: formatDate(report.latestDate, dates, "dayMonth") })}
          </Notice>
        )}
        {report.districtMissing && (
          <Notice>{fill(t.districtMissing, { district: sel.district, state: sel.state })}</Notice>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          <PriceCard t={t} dates={dates} report={report} unit={unit} place={place} />
          <BestMarketCard
            t={t}
            report={report}
            unit={unit}
            place={place}
            qty={sel.qty}
            onQty={sel.setQty}
          />
        </div>

        <MarketList
          key={`${sel.state}|${report.commodity}`}
          t={t}
          dates={dates}
          report={report}
          unit={unit}
          hasDistrict={report.scope === "district"}
        />
        <FullReport
          key={`full|${sel.state}|${report.commodity}`}
          t={t}
          dates={dates}
          report={report}
          unit={unit}
          state={sel.state}
        />

        <div className="flex flex-col gap-1 text-[13px] leading-relaxed text-foreground/80">
          <div>
            <b>{t.min}</b>: {t.defMin} · <b>{t.modal}</b>: {t.defModal} · <b>{t.max}</b>: {t.defMax}
          </div>
          <div className="text-xs text-muted-foreground">
            {t.footer} {sel.state === "Gujarat" && t.footerMan}
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="text-sm font-medium text-muted-foreground">{t.eyebrow}</div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {sel.commodity ? fill(t.heroTitle, { crop: sel.commodity }) : t.title}
          </h2>
          {report && (
            <p className="mt-1.5 text-sm text-muted-foreground">
              {fill(t.reportedLine, {
                date: formatDate(report.latestDate, dates, "weekdayDayMonth"),
                place,
                count: report.headlineMarkets,
              })}
            </p>
          )}
        </div>
        <div role="group" aria-label={t.unitGroup} className="flex rounded-full bg-muted p-1">
          {unitButton("quintal", t.unitQuintal)}
          {unitButton("20kg", t.unit20kg)}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field label={t.crop}>
          {(id) => (
            <select
              id={id}
              className={SELECT_CLASS}
              value={sel.commodity}
              disabled={!sel.commodities.length}
              onChange={(e) => sel.chooseCommodity(e.target.value)}
            >
              {!sel.commodities.length && <option value="">{t.chooseCrop}</option>}
              {sel.commodities.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t.state}>
          {(id) => (
            <select id={id} className={SELECT_CLASS} value={sel.state} onChange={(e) => sel.chooseState(e.target.value)}>
              {!sel.state && <option value="">{t.chooseState}</option>}
              {STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t.district}>
          {(id) => (
            <select
              id={id}
              className={SELECT_CLASS}
              value={sel.district}
              disabled={!sel.districts.length}
              onChange={(e) => sel.chooseDistrict(e.target.value)}
            >
              <option value="">{fill(t.allDistricts, { state: sel.state })}</option>
              {sel.districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>

      <div className="min-h-5 text-xs text-muted-foreground" aria-live="polite">
        {sel.isFetching && !sel.loading && hasData && (
          <span className="inline-flex items-center gap-1.5">
            <Loader2 className="size-3.5 animate-spin" aria-hidden />
            {t.refreshing}
          </span>
        )}
      </div>

      {body}
    </div>
  );
}

export default MandiPrice;
