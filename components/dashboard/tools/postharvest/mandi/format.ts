import type { TranslationType } from "@/constants/content";
import { formatDate } from "@/lib/formatDate";
import { inr, toUnit, type PriceUnit } from "@/lib/mandi";

export type MandiT = TranslationType["mandi"];

/** Fill `{{name}}` placeholders in a translated string. */
export function fill(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key: string) =>
    key in vars ? String(vars[key]) : "",
  );
}

/** "per quintal" / "per 20 kg" */
export function unitShort(t: MandiT, unit: PriceUnit): string {
  return unit === "20kg" ? t.per20kg : t.perQuintal;
}

/** Price (Rs/quintal) in the chosen unit, digits only: "3,850". */
export function priceIn(unit: PriceUnit, perQuintal: number): string {
  return inr(toUnit(perQuintal, unit));
}

export function shortDate(iso: string, dates: TranslationType["dates"]): string {
  return formatDate(iso, dates, "dayMonth");
}
