/**
 * Mandi price logic: pure functions, no React, no network.
 *
 * Everything the Mandi Price screens show is derived here from the rows that
 * `useMandiData` loads from Supabase (a rolling ~30 day APMC snapshot, one row
 * per state/district/market/commodity/variety/day, prices in Rs per quintal).
 *
 * What the data does NOT have, so the UI must never pretend to: distance to a
 * market, arrival quantities, or a row for every market on every day.
 *
 * This file is identical in farmrisk/ and farmrisk-app/.
 */

export interface MandiRow {
  /** state */
  s: string;
  /** district */
  d: string;
  /** market */
  m: string;
  /** commodity */
  c: string;
  /** variety */
  v: string;
  /** arrival date, YYYY-MM-DD */
  t: string;
  /** min price, Rs / quintal */
  a: number;
  /** max price, Rs / quintal */
  b: number;
  /** modal price, Rs / quintal */
  p: number;
}

export const STATES = [
  "Andhra Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chattisgarh",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Meghalaya",
  "NCT of Delhi",
  "Nagaland",
  "Odisha",
  "Pondicherry",
  "Punjab",
  "Rajasthan",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
] as const;

/** Tuning knobs, kept in one place so behaviour is easy to reason about. */
export const MANDI_CONFIG = {
  /** Days of history shown in the trend. */
  trendDays: 14,
  /** A market whose latest report is older than this (vs the newest day) is left out. */
  marketFreshDays: 3,
  /** Latest data this many days old triggers an "old prices" notice. */
  staleAfterDays: 2,
  /** A market modal this far from the others' median is flagged as unusual. */
  outlierHigh: 1.4,
  outlierLow: 0.6,
  /** Outlier checks need at least this many markets to mean anything. */
  outlierMinMarkets: 3,
  /** Below this move (%) a price is described as "about the same". */
  flatPct: 1,
} as const;

// ---------------------------------------------------------------------------
// Units
// ---------------------------------------------------------------------------

export type PriceUnit = "quintal" | "20kg";

const UNIT_KG: Record<PriceUnit, number> = { quintal: 100, "20kg": 20 };

/** Convert a Rs/quintal price into the chosen unit. */
export function toUnit(pricePerQuintal: number, unit: PriceUnit): number {
  return (pricePerQuintal * UNIT_KG[unit]) / 100;
}

/** Convert a quantity typed in `from` units into `to` units. */
export function convertQty(qty: number, from: PriceUnit, to: PriceUnit): number {
  return (qty * UNIT_KG[from]) / UNIT_KG[to];
}

/** Gujarat prices are quoted per 20 kg (1 man); everywhere else per quintal. */
export function defaultUnitFor(state: string): PriceUnit {
  return state === "Gujarat" ? "20kg" : "quintal";
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

/** 19250 -> "19,250" (Indian digit grouping, Latin digits in every language). */
export function inr(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return Math.round(n).toLocaleString("en-IN");
}

export function rupee(n: number | null | undefined): string {
  return "₹" + inr(n);
}

export function median(values: number[]): number | null {
  const s = values.filter((v) => Number.isFinite(v)).sort((x, y) => x - y);
  if (!s.length) return null;
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function dayNumber(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
}

/** Whole days from `fromIso` to `toIso` (positive when `toIso` is later). */
export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round(dayNumber(toIso) - dayNumber(fromIso));
}

/** Today as YYYY-MM-DD in the device's local time. */
export function localTodayIso(now: Date = new Date()): string {
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${mm}-${dd}`;
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** Rows that can actually be shown: a real date and a real modal price. */
export function cleanRows(rows: MandiRow[]): MandiRow[] {
  return rows.filter((r) => r && ISO_DAY.test(r.t) && r.p > 0 && !!r.m && !!r.c);
}

// ---------------------------------------------------------------------------
// Picking things: state, district, commodity
// ---------------------------------------------------------------------------

/** Find a mandi state in free text such as "Gandhinagar, Gujarat, India". */
export function detectState(...texts: (string | null | undefined)[]): string | null {
  const hay = norm(texts.filter(Boolean).join(" "));
  if (!hay) return null;
  // "Chhattisgarh" is how people (and Google) spell it; the dataset says "Chattisgarh".
  const aliased = hay.replace("chhattisgarh", "chattisgarh").replace("delhi", "nct of delhi");
  return STATES.find((s) => aliased.includes(norm(s))) ?? null;
}

/** Find which of the available districts a location text mentions. */
export function detectDistrict(
  districts: string[],
  ...texts: (string | null | undefined)[]
): string | null {
  const hay = norm(texts.filter(Boolean).join(" "));
  if (!hay) return null;
  // Longest name first so "Kutch" never beats "West Kutch".
  const sorted = [...districts].sort((a, b) => b.length - a.length);
  return sorted.find((d) => d && hay.includes(norm(d))) ?? null;
}

export interface CommodityOption {
  name: string;
  /** Distinct markets that reported it in the stored window. */
  markets: number;
}

/** Commodities in the data, most widely reported first (the ones farmers grow). */
export function listCommodities(rows: MandiRow[]): CommodityOption[] {
  const byName = new Map<string, Set<string>>();
  for (const r of cleanRows(rows)) {
    const set = byName.get(r.c) ?? new Set<string>();
    set.add(r.m);
    byName.set(r.c, set);
  }
  return [...byName.entries()]
    .map(([name, set]) => ({ name, markets: set.size }))
    .sort((a, b) => b.markets - a.markets || a.name.localeCompare(b.name));
}

/** Districts that have prices for `commodity` (all districts when empty). */
export function listDistricts(rows: MandiRow[], commodity: string): string[] {
  const set = new Set<string>();
  for (const r of cleanRows(rows)) {
    if ((!commodity || r.c === commodity) && r.d) set.add(r.d);
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}

/**
 * Match a crop name ("Cotton", "Groundnut (Moongphali)") to a commodity in the
 * data. Exact match wins, then either name containing the other.
 */
export function matchCommodity(
  commodities: CommodityOption[],
  ...cropNames: (string | null | undefined)[]
): string | null {
  const names = cropNames.map((n) => norm(n ?? "")).filter((n) => n.length > 2);
  for (const crop of names) {
    const exact = commodities.find((c) => norm(c.name) === crop);
    if (exact) return exact.name;
    const loose = commodities.find((c) => {
      const cn = norm(c.name);
      return cn.includes(crop) || crop.includes(cn);
    });
    if (loose) return loose.name;
  }
  return null;
}

// ---------------------------------------------------------------------------
// The report
// ---------------------------------------------------------------------------

export type MarketTag = "highest" | "lowest" | "yourDistrict";

export interface MarketPrice {
  market: string;
  district: string;
  /** Rs / quintal. Min and max are widened to include modal if the source was inconsistent. */
  min: number;
  modal: number;
  max: number;
  /** Date this market last reported. */
  date: string;
  /** Reported on the headline day (false = an older report still inside the freshness window). */
  isLatest: boolean;
  varieties: string[];
  inDistrict: boolean;
  /** Min, modal and max are all the same number: effectively one trade. */
  singleTrade: boolean;
  /** Variety is literally "Other", so it may not be the crop being asked about. */
  otherVariety: boolean;
  /** Far above / below the other markets: probably a different variety or quality. */
  outlier: "high" | "low" | null;
  tags: MarketTag[];
  /** Name in the farmer's language (set by the screen; falls back to `market`). */
  label?: string;
  /** Straight-line km from the farmer's location (set by the screen; null if unknown). */
  distanceKm?: number | null;
  /** True when the market itself was not geocoded and its district centre stands in. */
  distanceApprox?: boolean;
}

export interface DayChange {
  /** Rs / quintal, positive = went up. */
  diff: number;
  pct: number;
  direction: "up" | "down" | "flat";
  /** Day compared against. */
  fromDate: string;
  /** True when that day is exactly one day before the latest. */
  isYesterday: boolean;
}

export interface TrendPoint {
  date: string;
  /** Median modal, Rs / quintal. */
  value: number;
}

export interface Trend {
  points: TrendPoint[];
  first: TrendPoint;
  last: TrendPoint;
  /** Lowest / highest points, only when they are not the two end points. */
  low: TrendPoint | null;
  high: TrendPoint | null;
  diff: number;
  pct: number;
  direction: "up" | "down" | "flat";
  spanDays: number;
}

export interface MandiReport {
  commodity: string;
  /** Newest day with data in scope. */
  latestDate: string;
  /** How old that is versus `today`. */
  ageDays: number;
  isStale: boolean;
  /** "district": headline covers the chosen district. "state": covers all markets in the state. */
  scope: "district" | "state";
  /** A district was asked for but had no prices, so the state is shown instead. */
  districtMissing: boolean;
  /** Median of the modal prices of markets that reported on `latestDate`, Rs / quintal. */
  modal: number;
  /** Lowest min and highest max across those markets. */
  min: number;
  max: number;
  /** Markets inside the headline scope that reported on `latestDate`. */
  headlineMarkets: number;
  change: DayChange | null;
  trend: Trend | null;
  /** Best market inside the scope, preferring ones with no warnings. */
  best: MarketPrice | null;
  /** If the scope is a district and another market in the state pays clearly more. */
  betterElsewhere: { market: MarketPrice; extra: number } | null;
  /** Every market in the state with a recent report, highest modal first. */
  markets: MarketPrice[];
  /** The raw rows behind `markets`, for the full report and CSV. */
  detailRows: MandiRow[];
}

interface MarketAgg {
  market: string;
  district: string;
  rows: MandiRow[];
  date: string;
}

function marketKey(r: Pick<MandiRow, "d" | "m">): string {
  return `${r.d}\u0000${r.m}`;
}

/** Collapse one market's rows for one day (several varieties) into one price. */
function aggregate(rows: MandiRow[]): { min: number; modal: number; max: number } {
  const modal = median(rows.map((r) => r.p)) as number;
  // Government data sometimes has min above max, or modal outside them. Take the
  // extremes of every reported number so Min <= Modal <= Max always holds.
  const all = rows.flatMap((r) => [r.a, r.b, r.p]).filter((v) => v > 0);
  return { min: Math.min(modal, ...all), modal, max: Math.max(modal, ...all) };
}

function directionOf(pct: number): "up" | "down" | "flat" {
  if (Math.abs(pct) < MANDI_CONFIG.flatPct) return "flat";
  return pct > 0 ? "up" : "down";
}

export interface ReportOptions {
  commodity: string;
  /** Empty string = whole state. */
  district?: string;
  /** Override "today" (tests). */
  today?: string;
}

/**
 * Turn raw rows into everything the screens need. Returns null when there is
 * nothing at all to show for the commodity.
 */
export function buildReport(rows: MandiRow[], opts: ReportOptions): MandiReport | null {
  const today = opts.today ?? localTodayIso();
  const pool = cleanRows(rows).filter((r) => r.c === opts.commodity);
  if (!pool.length) return null;

  const wantDistrict = opts.district ?? "";
  const districtHasData = !!wantDistrict && pool.some((r) => r.d === wantDistrict);
  const scope: "district" | "state" = districtHasData ? "district" : "state";
  const scoped = scope === "district" ? pool.filter((r) => r.d === wantDistrict) : pool;

  const days = [...new Set(scoped.map((r) => r.t))].sort();
  const latestDate = days[days.length - 1];

  // --- every market's most recent report within the freshness window --------
  const stateDays = [...new Set(pool.map((r) => r.t))].sort();
  const stateLatest = stateDays[stateDays.length - 1];
  const byMarket = new Map<string, MarketAgg>();
  for (const r of pool) {
    const k = marketKey(r);
    const cur = byMarket.get(k);
    if (!cur || r.t > cur.date) byMarket.set(k, { market: r.m, district: r.d, rows: [], date: r.t });
  }
  for (const r of pool) {
    const agg = byMarket.get(marketKey(r));
    if (agg && r.t === agg.date) agg.rows.push(r);
  }
  const fresh = [...byMarket.values()].filter(
    (a) => a.date === latestDate || daysBetween(a.date, stateLatest) <= MANDI_CONFIG.marketFreshDays,
  );

  // Outlier detection against the median of everyone's modal.
  const allModals = fresh.map((a) => aggregate(a.rows).modal);
  const groupMedian = median(allModals) ?? 0;
  const canJudge = fresh.length >= MANDI_CONFIG.outlierMinMarkets && groupMedian > 0;

  const markets: MarketPrice[] = fresh.map((a) => {
    const price = aggregate(a.rows);
    const varieties = [...new Set(a.rows.map((r) => r.v).filter(Boolean))];
    let outlier: MarketPrice["outlier"] = null;
    if (canJudge) {
      if (price.modal > groupMedian * MANDI_CONFIG.outlierHigh) outlier = "high";
      else if (price.modal < groupMedian * MANDI_CONFIG.outlierLow) outlier = "low";
    }
    return {
      market: a.market,
      district: a.district,
      ...price,
      date: a.date,
      isLatest: a.date === latestDate,
      varieties,
      inDistrict: !!wantDistrict && a.district === wantDistrict,
      singleTrade: price.min === price.modal && price.modal === price.max,
      otherVariety: varieties.some((v) => norm(v) === "other"),
      outlier,
      tags: [],
    };
  });
  markets.sort((x, y) => y.modal - x.modal || x.market.localeCompare(y.market));

  // --- headline: markets in scope that reported on the newest day ----------
  const headline = markets.filter(
    (m) => m.date === latestDate && (scope === "state" || m.district === wantDistrict),
  );
  // `latestDate` came from `scoped`, so there is always at least one.
  const modal = median(headline.map((m) => m.modal)) as number;
  const min = Math.min(...headline.map((m) => m.min));
  const max = Math.max(...headline.map((m) => m.max));

  // --- change vs the previous reporting day (same markets only) -------------
  const change = buildChange(scoped, latestDate);

  // --- trend ----------------------------------------------------------------
  const trend = buildTrend(scoped);

  // --- best place -----------------------------------------------------------
  const inScope = markets.filter((m) => scope === "state" || m.district === wantDistrict);
  const reliable = inScope.filter((m) => !m.outlier && !m.otherVariety && !m.singleTrade);
  const best = (reliable.length ? reliable : inScope)[0] ?? null;

  let betterElsewhere: MandiReport["betterElsewhere"] = null;
  if (scope === "district" && best) {
    const elsewhere = markets.filter(
      (m) => m.district !== wantDistrict && !m.outlier && !m.otherVariety && !m.singleTrade,
    )[0];
    // Only worth a mention if it is a real difference, not rounding noise.
    if (elsewhere && elsewhere.modal >= best.modal * 1.05) {
      betterElsewhere = { market: elsewhere, extra: elsewhere.modal - best.modal };
    }
  }

  // --- tags -----------------------------------------------------------------
  const tagPool = markets.filter((m) => !m.singleTrade && !m.outlier && !m.otherVariety);
  if (tagPool.length >= 2) {
    tagPool[0].tags.push("highest");
    tagPool[tagPool.length - 1].tags.push("lowest");
  }
  for (const m of markets) if (m.inDistrict) m.tags.push("yourDistrict");

  const shownKeys = new Set(markets.map((m) => marketKey({ d: m.district, m: m.market })));
  const detailRows = pool
    .filter((r) => shownKeys.has(marketKey(r)) && r.t === byMarket.get(marketKey(r))?.date)
    .sort((x, y) => y.p - x.p || x.m.localeCompare(y.m));

  const ageDays = Math.max(0, daysBetween(latestDate, today));
  return {
    commodity: opts.commodity,
    latestDate,
    ageDays,
    isStale: ageDays > MANDI_CONFIG.staleAfterDays,
    scope,
    districtMissing: !!wantDistrict && !districtHasData,
    modal,
    min,
    max,
    headlineMarkets: headline.length,
    change,
    trend,
    best,
    betterElsewhere,
    markets,
    detailRows,
  };
}

/** Compare the latest day with the day before it, using only markets present on both. */
function buildChange(scoped: MandiRow[], latestDate: string): DayChange | null {
  const days = [...new Set(scoped.map((r) => r.t))].sort();
  const idx = days.indexOf(latestDate);
  if (idx <= 0) return null;
  const prevDate = days[idx - 1];

  const modalsOn = (date: string) => {
    const out = new Map<string, number[]>();
    for (const r of scoped) {
      if (r.t !== date) continue;
      const k = marketKey(r);
      out.set(k, [...(out.get(k) ?? []), r.p]);
    }
    return out;
  };
  const now = modalsOn(latestDate);
  const before = modalsOn(prevDate);
  const common = [...now.keys()].filter((k) => before.has(k));
  if (!common.length) return null;

  const cur = median(common.map((k) => median(now.get(k)!) as number)) as number;
  const prev = median(common.map((k) => median(before.get(k)!) as number)) as number;
  if (!(prev > 0)) return null;
  const diff = cur - prev;
  const pct = (diff / prev) * 100;
  return {
    diff,
    pct,
    direction: directionOf(pct),
    fromDate: prevDate,
    isYesterday: daysBetween(prevDate, latestDate) === 1,
  };
}

function buildTrend(scoped: MandiRow[]): Trend | null {
  const days = [...new Set(scoped.map((r) => r.t))].sort();
  const recent = days.slice(-MANDI_CONFIG.trendDays);
  const points: TrendPoint[] = [];
  for (const date of recent) {
    const v = median(scoped.filter((r) => r.t === date).map((r) => r.p));
    if (v !== null) points.push({ date, value: v });
  }
  if (points.length < 3) return null;

  const first = points[0];
  const last = points[points.length - 1];
  const diff = last.value - first.value;
  const pct = first.value > 0 ? (diff / first.value) * 100 : 0;

  const interior = points.slice(1, -1);
  const lowest = interior.reduce((a, b) => (b.value < a.value ? b : a), interior[0]);
  const highest = interior.reduce((a, b) => (b.value > a.value ? b : a), interior[0]);
  // Only call out a dip/spike if it clearly sticks out beyond both ends.
  const ends = [first.value, last.value];
  const low = lowest.value < Math.min(...ends) * 0.95 ? lowest : null;
  const high = highest.value > Math.max(...ends) * 1.05 ? highest : null;

  return {
    points,
    first,
    last,
    low,
    high,
    diff,
    pct,
    direction: directionOf(pct),
    spanDays: daysBetween(first.date, last.date),
  };
}

// ---------------------------------------------------------------------------
// Earnings
// ---------------------------------------------------------------------------

export interface Earnings {
  atMin: number;
  atModal: number;
  atMax: number;
}

/** What `qty` (in `unit`) sells for. Prices are Rs / quintal. */
export function estimateEarnings(
  qty: number,
  unit: PriceUnit,
  price: { min: number; modal: number; max: number },
): Earnings {
  const q = Number.isFinite(qty) && qty > 0 ? qty : 0;
  return {
    atMin: q * toUnit(price.min, unit),
    atModal: q * toUnit(price.modal, unit),
    atMax: q * toUnit(price.max, unit),
  };
}

/** Parse what a farmer typed ("50", "2.5", "1,200"); anything unusable is 0. */
export function parseQty(text: string): number {
  const n = parseFloat(text.replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 1e7) : 0;
}

/** Format a quantity without float noise (2.5, not 2.4999999). */
export function formatQty(n: number): string {
  return String(Math.round(n * 100) / 100);
}

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------

const CSV_HEAD = [
  "State",
  "District",
  "Market",
  "Commodity",
  "Variety",
  "Date",
  "Min_Rs_per_quintal",
  "Max_Rs_per_quintal",
  "Modal_Rs_per_quintal",
];

function csvCell(v: string | number): string {
  let s = String(v ?? "");
  // Stop spreadsheet apps from running a cell that starts like a formula.
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

export function buildCsv(rows: MandiRow[]): string {
  const lines = [CSV_HEAD.map(csvCell).join(",")];
  for (const r of rows) {
    lines.push([r.s, r.d, r.m, r.c, r.v, r.t, r.a, r.b, r.p].map(csvCell).join(","));
  }
  return lines.join("\n");
}

export function csvFileName(state: string, commodity: string, date: string): string {
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `mandi-${slug(state)}-${slug(commodity)}-${date}.csv`;
}

// ---------------------------------------------------------------------------
// Distance and ranking
// ---------------------------------------------------------------------------

export type LatLon = readonly [number, number];
export type MarketSort = "nearest" | "highest" | "lowest";

/** Key into market_locations.json: "State|District|Market". */
export function marketLocationKey(state: string, district: string, market: string): string {
  return `${state}|${district}|${market}`;
}

/** Great-circle distance in km (haversine). */
export function distanceKm(a: LatLon, b: LatLon): number {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad;
  const dLon = (b[1] - a[1]) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** "4", "37", "120": whole km, never "0"; "≈37" when the distance is approximate. */
export function formatKm(km: number, approx = false): string {
  return (approx ? "≈" : "") + String(Math.max(1, Math.round(km)));
}

type Rankable = Pick<MarketPrice, "modal" | "inDistrict" | "distanceKm">;

/**
 * Order markets for the list.
 * - nearest: by distance; markets without a location go last. When no market
 *   has a distance (no location yet), it falls back to "my district first".
 *   Ties keep the better price first.
 * - highest / lowest: by modal price.
 */
export function sortMarkets<T extends Rankable>(markets: T[], sort: MarketSort): T[] {
  const list = [...markets];
  if (sort === "highest") return list.sort((a, b) => b.modal - a.modal);
  if (sort === "lowest") return list.sort((a, b) => a.modal - b.modal);
  const anyDistance = list.some((m) => m.distanceKm != null);
  return list.sort((a, b) => {
    if (anyDistance) {
      const da = a.distanceKm ?? Number.POSITIVE_INFINITY;
      const db = b.distanceKm ?? Number.POSITIVE_INFINITY;
      if (da !== db) return da - db;
    }
    if (a.inDistrict !== b.inDistrict) return Number(b.inDistrict) - Number(a.inDistrict);
    return b.modal - a.modal;
  });
}
