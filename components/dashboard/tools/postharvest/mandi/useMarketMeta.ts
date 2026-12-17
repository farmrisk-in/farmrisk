"use client";

import { useQuery } from "@tanstack/react-query";
import type { LatLon } from "@/lib/mandi";

/**
 * Static per-market data shipped under /public/data:
 * - market-locations.json: geotag of every market (Open-Meteo/GeoNames geocoding, or the
 *   district centre when the market itself was not found), for "Nearest".
 * - market-names/<lang>.json: market names in each language (English is the
 *   name itself, so it has no file).
 * Both rarely change, so they are fetched once and kept for the session.
 */

/** Where a market is; `approx` when only its district centre is known. */
export interface MarketSpot {
  at: LatLon;
  approx: boolean;
}

interface LocationFile {
  markets: Record<string, [number, number, string]>;
}

async function getJson<T>(url: string): Promise<T | null> {
  const res = await fetch(url);
  if (!res.ok) return null;
  return (await res.json()) as T;
}

export function useMarketLocations() {
  return useQuery({
    queryKey: ["mandi-market-locations"],
    queryFn: () => getJson<LocationFile>("/data/market-locations.json"),
    staleTime: Infinity,
    gcTime: Infinity,
    select: (file): Map<string, MarketSpot> => {
      const map = new Map<string, MarketSpot>();
      for (const [key, v] of Object.entries(file?.markets ?? {})) {
        map.set(key, { at: [v[0], v[1]], approx: v[2] === "district" });
      }
      return map;
    },
  });
}

export function useMarketNames(language: string) {
  return useQuery({
    queryKey: ["mandi-market-names", language],
    queryFn: () =>
      language === "en"
        ? Promise.resolve({} as Record<string, string>)
        : getJson<Record<string, string>>(`/data/market-names/${language}.json`).then((d) => d ?? {}),
    staleTime: Infinity,
    gcTime: Infinity,
  });
}
