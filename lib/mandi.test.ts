import { describe, expect, test } from "bun:test";
import {
  distanceKm,
  formatKm,
  sortMarkets,
  buildCsv,
  buildReport,
  cleanRows,
  convertQty,
  daysBetween,
  defaultUnitFor,
  detectDistrict,
  detectState,
  estimateEarnings,
  listCommodities,
  matchCommodity,
  median,
  parseQty,
  toUnit,
  type MandiRow,
} from "./mandi";

const row = (o: Partial<MandiRow> & Pick<MandiRow, "m" | "t" | "p">): MandiRow => ({
  s: "Gujarat",
  d: "Mehsana",
  c: "Ajwan",
  v: "Ajwan",
  a: o.p,
  b: o.p,
  ...o,
});

describe("units", () => {
  test("converts quintal prices to 20 kg", () => {
    expect(toUnit(19250, "20kg")).toBe(3850);
    expect(toUnit(19250, "quintal")).toBe(19250);
  });
  test("converts quantities both ways", () => {
    expect(convertQty(50, "20kg", "quintal")).toBe(10);
    expect(convertQty(10, "quintal", "20kg")).toBe(50);
  });
  test("only Gujarat defaults to 20 kg", () => {
    expect(defaultUnitFor("Gujarat")).toBe("20kg");
    expect(defaultUnitFor("Punjab")).toBe("quintal");
  });
});

describe("helpers", () => {
  test("median", () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(median([NaN, 5])).toBe(5);
  });
  test("daysBetween ignores DST/timezones", () => {
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
  });
  test("parseQty is forgiving but safe", () => {
    expect(parseQty("1,200")).toBe(1200);
    expect(parseQty("abc")).toBe(0);
    expect(parseQty("-5")).toBe(0);
    expect(parseQty("")).toBe(0);
  });
  test("cleanRows drops zero-price and bad-date rows", () => {
    const rows = [row({ m: "A", t: "2026-11-27", p: 0 }), row({ m: "B", t: "bad", p: 5 }), row({ m: "C", t: "2026-11-27", p: 5 })];
    expect(cleanRows(rows).map((r) => r.m)).toEqual(["C"]);
  });
});

describe("detection", () => {
  test("state from location text", () => {
    expect(detectState("Gandhinagar, Gujarat, India")).toBe("Gujarat");
    expect(detectState("Raipur, Chhattisgarh")).toBe("Chattisgarh");
    expect(detectState("New Delhi, Delhi")).toBe("NCT of Delhi");
    expect(detectState("Kathmandu, Nepal")).toBeNull();
    expect(detectState(undefined, "")).toBeNull();
  });
  test("district from location text, longest first", () => {
    expect(detectDistrict(["Kutch", "West Kutch"], "Bhuj, West Kutch, Gujarat")).toBe("West Kutch");
    expect(detectDistrict(["Mehsana"], "Pune")).toBeNull();
  });
  test("commodities sorted by markets, crop matching", () => {
    const rows = [
      row({ m: "A", t: "2026-11-27", p: 1, c: "Cotton" }),
      row({ m: "B", t: "2026-11-27", p: 1, c: "Cotton" }),
      row({ m: "A", t: "2026-11-27", p: 1, c: "Ajwan" }),
    ];
    const list = listCommodities(rows);
    expect(list.map((c) => c.name)).toEqual(["Cotton", "Ajwan"]);
    expect(matchCommodity(list, "cotton")).toBe("Cotton");
    expect(matchCommodity(list, "Ajwan (Carom)")).toBe("Ajwan");
    expect(matchCommodity(list, "Rice")).toBeNull();
    expect(matchCommodity(list, "ab")).toBeNull();
  });
});

describe("buildReport", () => {
  const TODAY = "2026-11-27";
  // 3 markets, 4 days. Unjha in Mehsana, Jamnagar far away and much higher, Porbandar one trade.
  const rows: MandiRow[] = [
    row({ m: "Unjha", t: "2026-11-24", p: 19000, a: 10000, b: 21000 }),
    row({ m: "Unjha", t: "2026-11-25", p: 19500, a: 10000, b: 21000 }),
    row({ m: "Unjha", t: "2026-11-26", p: 19500, a: 10000, b: 21500 }),
    row({ m: "Unjha", t: "2026-11-27", p: 19250, a: 10000, b: 21605 }),
    row({ m: "Mehsana", t: "2026-11-26", p: 18000, a: 15000, b: 19000 }),
    row({ m: "Mehsana", t: "2026-11-27", p: 18500, a: 15000, b: 19500 }),
    row({ m: "Jamnagar", d: "Jamnagar", t: "2026-11-27", p: 28000, a: 16000, b: 29000, v: "Other" }),
    row({ m: "Porbandar", d: "Porbandar", t: "2026-11-27", p: 10000 }),
    row({ m: "Rajkot", d: "Rajkot", t: "2026-11-27", p: 19000, a: 17000, b: 20000 }),
  ];

  test("returns null for an unknown commodity", () => {
    expect(buildReport(rows, { commodity: "Nope", today: TODAY })).toBeNull();
    expect(buildReport([], { commodity: "Ajwan", today: TODAY })).toBeNull();
  });

  test("state scope: median across markets that reported on the latest day", () => {
    const r = buildReport(rows, { commodity: "Ajwan", today: TODAY })!;
    expect(r.scope).toBe("state");
    expect(r.latestDate).toBe("2026-11-27");
    expect(r.headlineMarkets).toBe(5);
    expect(r.modal).toBe(19000); // median of 19250, 18500, 28000, 10000, 19000
    expect(r.min).toBe(10000);
    expect(r.max).toBe(29000);
    expect(r.isStale).toBe(false);
  });

  test("flags single trade, other variety and outliers; never picks them as best", () => {
    const r = buildReport(rows, { commodity: "Ajwan", today: TODAY })!;
    const by = Object.fromEntries(r.markets.map((m) => [m.market, m]));
    expect(by.Porbandar.singleTrade).toBe(true);
    expect(by.Porbandar.outlier).toBe("low");
    expect(by.Jamnagar.otherVariety).toBe(true);
    expect(by.Jamnagar.outlier).toBe("high");
    expect(r.best?.market).toBe("Unjha");
    expect(by.Unjha.tags).toContain("highest");
    expect(by.Mehsana.tags).toContain("lowest");
  });

  test("district scope narrows the headline and finds a better market elsewhere", () => {
    const r = buildReport(rows, { commodity: "Ajwan", district: "Mehsana", today: TODAY })!;
    expect(r.scope).toBe("district");
    expect(r.headlineMarkets).toBe(2);
    expect(r.modal).toBe(18875);
    expect(r.best?.market).toBe("Unjha");
    expect(r.markets.find((m) => m.market === "Unjha")?.tags).toContain("yourDistrict");
    // Rajkot (19000) is not 5% above Unjha (19250): no "better elsewhere" callout.
    expect(r.betterElsewhere).toBeNull();
    // The state-wide list is still complete.
    expect(r.markets.length).toBe(5);
  });

  test("unknown district falls back to the state and says so", () => {
    const r = buildReport(rows, { commodity: "Ajwan", district: "Atlantis", today: TODAY })!;
    expect(r.scope).toBe("state");
    expect(r.districtMissing).toBe(true);
  });

  test("day change compares only markets present on both days", () => {
    const r = buildReport(rows, { commodity: "Ajwan", district: "Mehsana", today: TODAY })!;
    // Unjha 19500 -> 19250 and Mehsana 18000 -> 18500: medians 18750 -> 18875
    expect(r.change?.fromDate).toBe("2026-11-26");
    expect(r.change?.isYesterday).toBe(true);
    expect(r.change?.diff).toBe(125);
    // +0.7% is inside the "about the same" band.
    expect(r.change?.direction).toBe("flat");
  });

  test("trend needs 3 days and reports the move", () => {
    const r = buildReport(rows, { commodity: "Ajwan", district: "Mehsana", today: TODAY })!;
    expect(r.trend).not.toBeNull();
    expect(r.trend!.points.length).toBe(4);
    expect(r.trend!.first.date).toBe("2026-11-24");
    const short = buildReport(rows.filter((x) => x.t >= "2026-11-26"), { commodity: "Ajwan", district: "Mehsana", today: TODAY })!;
    expect(short.trend).toBeNull();
  });

  test("trend calls out a sharp dip in the middle", () => {
    const dip: MandiRow[] = [21300, 20000, 16000, 19550, 19250].map((p, i) =>
      row({ m: "Unjha", t: `2026-11-${String(20 + i).padStart(2, "0")}`, p }),
    );
    const r = buildReport(dip, { commodity: "Ajwan", today: "2026-11-24" })!;
    expect(r.trend!.low?.date).toBe("2026-11-22");
    expect(r.trend!.direction).toBe("down");
  });

  test("old data is marked stale", () => {
    const r = buildReport(rows, { commodity: "Ajwan", today: "2026-12-03" })!;
    expect(r.ageDays).toBe(6);
    expect(r.isStale).toBe(true);
  });

  test("a market that stopped reporting long ago is left out", () => {
    const withOld = [...rows, row({ m: "Ghost", d: "Surat", t: "2026-11-10", p: 30000 })];
    const r = buildReport(withOld, { commodity: "Ajwan", today: TODAY })!;
    expect(r.markets.some((m) => m.market === "Ghost")).toBe(false);
  });

  test("a district that last reported long before the state still gets a headline", () => {
    const old = [
      row({ m: "Unjha", t: "2026-11-10", p: 100 }),
      row({ m: "Unjha", t: "2026-11-11", p: 110 }),
      row({ m: "Other mkt", d: "Surat", t: "2026-11-27", p: 500 }),
    ];
    const r = buildReport(old, { commodity: "Ajwan", district: "Mehsana", today: TODAY })!;
    expect(r.scope).toBe("district");
    expect(r.modal).toBe(110);
    expect(r.isStale).toBe(true);
  });

  test("inconsistent min/max are widened around modal", () => {
    const bad = [row({ m: "X", t: "2026-11-27", p: 100, a: 150, b: 90 })];
    const r = buildReport(bad, { commodity: "Ajwan", today: TODAY })!;
    expect(r.markets[0].min).toBe(90);
    expect(r.markets[0].max).toBe(150);
  });

  test("a market with several varieties is combined into one row, details kept", () => {
    const multi = [
      row({ m: "X", t: "2026-11-27", p: 100, v: "A" }),
      row({ m: "X", t: "2026-11-27", p: 300, v: "B" }),
    ];
    const r = buildReport(multi, { commodity: "Ajwan", today: TODAY })!;
    expect(r.markets.length).toBe(1);
    expect(r.markets[0].varieties).toEqual(["A", "B"]);
    expect(r.detailRows.length).toBe(2);
  });
});

describe("earnings & csv", () => {
  test("earnings per unit", () => {
    const e = estimateEarnings(50, "20kg", { min: 10000, modal: 19250, max: 21605 });
    expect(e.atModal).toBe(50 * 3850);
    expect(e.atMin).toBe(100000);
    expect(estimateEarnings(NaN, "quintal", { min: 1, modal: 2, max: 3 }).atModal).toBe(0);
  });
  test("csv escapes quotes and neutralises formulas", () => {
    const csv = buildCsv([row({ m: '=HYPERLINK("x")', t: "2026-11-27", p: 5 })]);
    const [head, line] = csv.split("\n");
    expect(head.startsWith('"State"')).toBe(true);
    expect(line).toContain(`"'=HYPERLINK(""x"")"`);
  });
});

describe("distance and ranking", () => {
  const m = (name: string, modal: number, inDistrict: boolean, distanceKm: number | null) => ({
    name,
    modal,
    inDistrict,
    distanceKm,
  });

  test("haversine: Jaipur to Ajmer is about 120 km", () => {
    const d = distanceKm([26.9124, 75.7873], [26.4499, 74.6399]);
    expect(d).toBeGreaterThan(115);
    expect(d).toBeLessThan(130);
  });

  test("formatKm never says 0", () => {
    expect(formatKm(0.2)).toBe("1");
    expect(formatKm(36.6)).toBe("37");
    expect(formatKm(36.6, true)).toBe("≈37");
  });

  const list = [m("far-cheap", 1000, false, 80), m("near", 1500, false, 5), m("mine-no-loc", 1200, true, null), m("far-dear", 2500, false, 60)];

  test("nearest: by distance, unknown locations last", () => {
    expect(sortMarkets(list, "nearest").map((x) => x.name)).toEqual(["near", "far-dear", "far-cheap", "mine-no-loc"]);
  });

  test("nearest without any distance falls back to my district first, then price", () => {
    const noLoc = list.map((x) => ({ ...x, distanceKm: null }));
    expect(sortMarkets(noLoc, "nearest").map((x) => x.name)).toEqual(["mine-no-loc", "far-dear", "near", "far-cheap"]);
  });

  test("highest and lowest by modal price", () => {
    expect(sortMarkets(list, "highest")[0].name).toBe("far-dear");
    expect(sortMarkets(list, "lowest")[0].name).toBe("far-cheap");
  });

  test("does not mutate the input", () => {
    const before = list.map((x) => x.name);
    sortMarkets(list, "lowest");
    expect(list.map((x) => x.name)).toEqual(before);
  });
});
