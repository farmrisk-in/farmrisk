import { AlertCircle } from "lucide-react";
import type { MarketPrice } from "@/lib/mandi";
import type { MandiT } from "./format";

/** Plain-language reasons a market's price should be taken with care. */
export function warningsFor(m: MarketPrice, t: MandiT): string[] {
  const out: string[] = [];
  if (m.otherVariety) out.push(t.warnOther);
  if (m.outlier === "high") out.push(t.warnHigh);
  if (m.outlier === "low") out.push(t.warnLow);
  if (m.singleTrade) out.push(t.warnSingle);
  return out;
}

export function MarketWarnings({ market, t, onGreen = false }: { market: MarketPrice; t: MandiT; onGreen?: boolean }) {
  const list = warningsFor(market, t);
  if (!list.length) return null;
  return (
    <ul className="mt-3 flex flex-col gap-2">
      {list.map((text) => (
        <li
          key={text}
          className={
            onGreen
              ? "flex items-start gap-2 rounded-xl bg-white/10 px-3 py-2 text-[13px] leading-snug text-white"
              : "flex items-start gap-2 rounded-xl bg-amber-500/10 px-3 py-2 text-[13px] leading-snug text-amber-900 dark:text-amber-200"
          }
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}
