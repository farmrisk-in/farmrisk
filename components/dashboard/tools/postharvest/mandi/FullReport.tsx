"use client";

import { useState } from "react";
import { ChevronDown, Download } from "lucide-react";
import type { TranslationType } from "@/constants/content";
import { buildCsv, csvFileName, type MandiReport, type PriceUnit } from "@/lib/mandi";
import { fill, priceIn, shortDate, unitShort, type MandiT } from "./format";

const PAGE = 15;

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the browser a tick to start the download before releasing the blob.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The raw table, kept out of the way for traders and FPOs. */
export function FullReport({
  t,
  dates,
  report,
  unit,
  state,
}: {
  t: MandiT;
  dates: TranslationType["dates"];
  report: MandiReport;
  unit: PriceUnit;
  state: string;
}) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const rows = report.detailRows;

  const th = "px-2 py-2.5 font-medium";
  const td = "px-2 py-2.5";

  return (
    <section className="rounded-2xl border border-border bg-card px-5 py-1 shadow-sm sm:px-6">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 text-left"
      >
        <span className="text-[15px] font-semibold text-foreground">
          {t.reportTitle} <span className="font-normal text-muted-foreground">({t.reportFor})</span>
        </span>
        <span className="flex items-center gap-1 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
          {open ? t.hide : t.show}
          <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        </span>
      </button>

      {open && (
        <div className="pb-5">
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <caption className="sr-only">
                {report.commodity} · {unitShort(t, unit)}
              </caption>
              <thead>
                <tr className="border-b border-border bg-muted/50 text-xs text-muted-foreground">
                  <th scope="col" className={th}>{t.colMarket}</th>
                  <th scope="col" className={th}>{t.colDistrict}</th>
                  <th scope="col" className={th}>{t.colVariety}</th>
                  <th scope="col" className={th}>{t.colDate}</th>
                  <th scope="col" className={`${th} text-right`}>{t.min}</th>
                  <th scope="col" className={`${th} text-right`}>{t.modal}</th>
                  <th scope="col" className={`${th} text-right`}>{t.max}</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, shown).map((r, i) => (
                  <tr key={`${r.d}|${r.m}|${r.v}|${i}`} className="border-b border-border last:border-0">
                    <td className={td}>{r.m}</td>
                    <td className={`${td} text-muted-foreground`}>{r.d || "—"}</td>
                    <td className={`${td} text-muted-foreground`}>{r.v || "—"}</td>
                    <td className={`${td} text-muted-foreground`}>{shortDate(r.t, dates)}</td>
                    <td className={`${td} text-right tabular-nums`}>₹{priceIn(unit, r.a || r.p)}</td>
                    <td className={`${td} text-right font-semibold tabular-nums`}>₹{priceIn(unit, r.p)}</td>
                    <td className={`${td} text-right tabular-nums`}>₹{priceIn(unit, r.b || r.p)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            {shown < rows.length && (
              <button
                type="button"
                onClick={() => setShown((n) => n + PAGE)}
                className="h-10 cursor-pointer rounded-lg border border-border px-4 text-sm font-semibold text-emerald-700 hover:bg-muted dark:text-emerald-400"
              >
                {fill(t.showMore, { count: rows.length - shown })}
              </button>
            )}
            <button
              type="button"
              onClick={() => download(csvFileName(state, report.commodity, report.latestDate), buildCsv(rows))}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg px-1 text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
            >
              <Download className="size-4" aria-hidden />
              {t.downloadCsv}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
