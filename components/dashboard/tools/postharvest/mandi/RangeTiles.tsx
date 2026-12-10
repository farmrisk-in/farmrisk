import { cn } from "@/lib/utils";
import { priceIn, type MandiT } from "./format";
import type { PriceUnit } from "@/lib/mandi";

/** Min / Modal / Max in three equal tiles. `tone` adapts to a dark or light parent. */
export function RangeTiles({
  t,
  unit,
  price,
  tone = "light",
  size = "md",
}: {
  t: MandiT;
  unit: PriceUnit;
  price: { min: number; modal: number; max: number };
  tone?: "light" | "onGreen";
  size?: "sm" | "md";
}) {
  const onGreen = tone === "onGreen";
  const side = onGreen ? "bg-white/10 text-white" : "bg-muted text-foreground";
  const sideLabel = onGreen ? "text-emerald-100/80" : "text-muted-foreground";
  const mid = onGreen
    ? "bg-white text-emerald-800"
    : "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300";
  const num = size === "md" ? "text-lg" : "text-[15px]";

  const tile = (label: string, value: number, cls: string, labelCls: string, bold: boolean) => (
    <div className={cn("min-w-0 rounded-xl px-2 py-2.5 text-center", cls)}>
      <div className={cn("text-xs", labelCls, bold && "font-semibold")}>{label}</div>
      <div className={cn("mt-0.5 tabular-nums", num, bold ? "font-bold" : "font-semibold")}>
        ₹{priceIn(unit, value)}
      </div>
    </div>
  );

  return (
    <div className="grid grid-cols-3 gap-1.5">
      {tile(t.min, price.min, side, sideLabel, false)}
      {tile(t.modal, price.modal, mid, "", true)}
      {tile(t.max, price.max, side, sideLabel, false)}
    </div>
  );
}
