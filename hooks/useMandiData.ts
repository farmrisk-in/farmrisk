import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabaseClient";
import type { MandiRow } from "@/lib/mandi";

export type { MandiRow } from "@/lib/mandi";

/** Days of prices, counted back from the newest day stored for the state. */
const WINDOW_DAYS = 15;
/** PostgREST caps a response (commonly 1000 rows), so read in pages. */
const PAGE_SIZE = 1000;
/** Safety stop: 20 pages = 20k rows, far above one state's 15 days. */
const MAX_PAGES = 20;

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

async function fetchMandiData(stateName: string): Promise<MandiRow[]> {
  if (!stateName) return [];

  // 1. Newest day we hold for this state (the sync can lag, so never assume "today").
  const { data: latest, error: latestError } = await supabase
    .from("mandi_prices")
    .select("arrival_date")
    .eq("state", stateName)
    .order("arrival_date", { ascending: false })
    .limit(1);
  if (latestError) throw latestError;

  const newest = latest?.[0]?.arrival_date;
  if (!newest) return [];

  const from = new Date(`${newest}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - WINDOW_DAYS);
  const cutoff = from.toISOString().split("T")[0];

  // 2. Everything since then, page by page.
  const rows: MandiRow[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await supabase
      .from("mandi_prices")
      .select("state,district,market,commodity,variety,arrival_date,min_price,max_price,modal_price")
      .eq("state", stateName)
      .gte("arrival_date", cutoff)
      .order("arrival_date", { ascending: false })
      .order("id", { ascending: true })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
    if (error) throw error;
    if (!data?.length) break;

    for (const r of data) {
      rows.push({
        s: r.state || "",
        d: r.district || "",
        m: r.market || "",
        c: r.commodity || "",
        v: r.variety || "",
        t: r.arrival_date || "",
        a: num(r.min_price),
        b: num(r.max_price),
        p: num(r.modal_price),
      });
    }
    if (data.length < PAGE_SIZE) break;
  }
  return rows;
}

const EMPTY: MandiRow[] = [];

/**
 * Mandi prices for one state (cached 30 minutes).
 *
 * `loading` is true only while there is nothing to show yet; `isFetching` also
 * covers background refreshes, so the screen can keep old prices on screen
 * while a refresh runs. `error` is a message only when there is no data to fall
 * back on.
 */
export function useMandiData(stateName: string) {
  const query = useQuery<MandiRow[], Error>({
    queryKey: ["mandi-prices", stateName],
    queryFn: () => fetchMandiData(stateName),
    enabled: Boolean(stateName),
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 60 * 2,
    retry: 2,
  });

  return {
    data: query.data ?? EMPTY,
    loading: Boolean(stateName) && query.isPending,
    isFetching: query.isFetching,
    error: query.data ? null : (query.error?.message ?? null),
    refetch: query.refetch,
  };
}
