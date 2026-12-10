import type { TrendPoint } from "@/lib/mandi";

const W = 500;
const H = 120;
const PAD_X = 10;
const PAD_Y = 14;

/**
 * Plain line chart of the daily price. No axes: the start, end and low points
 * are written out underneath so nothing needs decoding.
 */
export function Sparkline({
  points,
  low,
  label,
}: {
  points: TrendPoint[];
  low: TrendPoint | null;
  label: string;
}) {
  const values = points.map((p) => p.value);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const x = (i: number) => PAD_X + (i * (W - 2 * PAD_X)) / (points.length - 1);
  const y = (v: number) => PAD_Y + ((hi - v) * (H - 2 * PAD_Y)) / span;

  const line = points.map((p, i) => `${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const lastIdx = points.length - 1;
  const lowIdx = low ? points.findIndex((p) => p.date === low.date) : -1;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full">
      <line
        x1={0}
        x2={W}
        y1={y(points[0].value)}
        y2={y(points[0].value)}
        className="stroke-border"
        strokeDasharray="4 4"
      />
      <polyline
        points={line}
        fill="none"
        strokeWidth={3}
        strokeLinejoin="round"
        strokeLinecap="round"
        className="stroke-emerald-600 dark:stroke-emerald-400"
      />
      {lowIdx > 0 && (
        <circle
          cx={x(lowIdx)}
          cy={y(points[lowIdx].value)}
          r={5}
          strokeWidth={2.5}
          className="fill-card stroke-amber-600"
        />
      )}
      <circle
        cx={x(lastIdx)}
        cy={y(points[lastIdx].value)}
        r={6}
        className="fill-emerald-600 dark:fill-emerald-400"
      />
    </svg>
  );
}
