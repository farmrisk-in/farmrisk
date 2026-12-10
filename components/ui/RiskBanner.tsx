import { CircleCheck, TriangleAlert } from "lucide-react";

/** Full-width, solid-colour strip so a card's overall risk can't be missed. */
export function RiskBanner({
  label,
  band,
  score,
  color,
}: {
  label: string;
  band: string;
  score: number;
  color: string;
}) {
  const Icon = score >= 40 ? TriangleAlert : CircleCheck;
  return (
    <div
      className="flex items-center gap-3 rounded-lg px-3 py-2.5 mb-3"
      // White text is unreadable on the amber "moderate" fill.
      style={{
        background: color,
        color: score >= 40 && score < 60 ? "#1c1917" : "#fff",
      }}
    >
      <Icon className="size-6 shrink-0" />
      <span className="text-xs font-bold uppercase tracking-wider">{label}</span>
      <span className="ml-auto text-xl font-extrabold uppercase leading-none text-right">
        {band}
      </span>
    </div>
  );
}
