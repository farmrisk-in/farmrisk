"use client";

import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { reverseGeocode } from "@/lib/api/locations";
import { useMandiData } from "@/hooks/useMandiData";
import { useSelectedCrop } from "@/hooks/useSelectedCrop";
import { useLocationContext } from "@/providers/LocationProvider";
import { useLanguage } from "@/hooks/useLanguage";
import { useMarketLocations, useMarketNames } from "./useMarketMeta";
import {
  buildReport,
  convertQty,
  defaultUnitFor,
  detectDistrict,
  detectState,
  distanceKm,
  formatQty,
  listCommodities,
  listDistricts,
  marketLocationKey,
  matchCommodity,
  parseQty,
  type MandiReport,
  type PriceUnit,
} from "@/lib/mandi";

/**
 * Everything the Mandi Price screen decides on the farmer's behalf.
 *
 * State and district are never picked here: they follow the location in the
 * search bar (or the selected farm). The crop follows the selected crop until
 * the farmer picks another one in this screen; changing the selected crop
 * again takes over. Each market gets its name in the farmer's language and
 * its distance from the farmer, for the Nearest / Highest / Lowest list.
 */
export function useMandiSelection() {
  const { selectedCrop } = useSelectedCrop();
  const { location } = useLocationContext();
  const { language } = useLanguage();
  const { data: locations } = useMarketLocations();
  const { data: names } = useMarketNames(language);

  // A pick only counts for the crop it was made under, so the dropdown stays
  // in sync when the selected crop changes elsewhere.
  const [picked, setPicked] = useState<{ cropId: string; name: string } | null>(null);
  const [pickedUnit, setPickedUnit] = useState<PriceUnit | null>(null);
  const [qtyText, setQtyText] = useState<string | null>(null);

  const lat = location?.lat;
  const lng = location?.lng;
  const textState = detectState(location?.displayName, location?.name);

  // A selected farm is labelled with its own name / crop and coordinates, which
  // name no state. Then look the place up from the farm's coordinates.
  const geo = useQuery({
    queryKey: ["mandi-reverse-geocode", lat?.toFixed(3), lng?.toFixed(3)],
    queryFn: () => reverseGeocode(lat!, lng!),
    enabled: !textState && lat != null && lng != null,
    staleTime: Infinity,
  });
  const geoText = !textState && geo.data
    ? [geo.data.district, geo.data.state, geo.data.displayName].filter(Boolean).join(", ")
    : "";

  const locName = location?.name;
  const locDisplay = geoText || location?.displayName;

  const state = textState ?? detectState(geoText) ?? "";
  const { data: rows, loading, isFetching, error, refetch } = useMandiData(state);

  const commodities = useMemo(() => listCommodities(rows), [rows]);
  const commodity = useMemo(() => {
    const pickedCommodity =
      picked && picked.cropId === (selectedCrop?.id ?? "general") ? picked.name : null;
    if (pickedCommodity && commodities.some((c) => c.name === pickedCommodity)) {
      return pickedCommodity;
    }
    const fromCrop =
      selectedCrop && selectedCrop.id !== "general"
        ? matchCommodity(commodities, selectedCrop.name, selectedCrop.id)
        : null;
    return fromCrop ?? commodities[0]?.name ?? "";
  }, [picked, commodities, selectedCrop]);

  const districts = useMemo(() => listDistricts(rows, commodity), [rows, commodity]);
  const district = useMemo(
    () => detectDistrict(districts, locDisplay, locName) ?? "",
    [districts, locDisplay, locName],
  );

  const report = useMemo((): MandiReport | null => {
    const base = commodity ? buildReport(rows, { commodity, district }) : null;
    if (!base) return null;
    const here = lat != null && lng != null ? ([lat, lng] as const) : null;
    const decorate = <T extends MandiReport["markets"][number]>(m: T): T => {
      const spot = locations?.get(marketLocationKey(state, m.district, m.market));
      return {
        ...m,
        label: names?.[m.market] || m.market,
        distanceKm: here && spot ? distanceKm(here, spot.at) : null,
        distanceApprox: spot?.approx ?? false,
      };
    };
    return {
      ...base,
      markets: base.markets.map(decorate),
      best: base.best ? decorate(base.best) : null,
      betterElsewhere: base.betterElsewhere
        ? { ...base.betterElsewhere, market: decorate(base.betterElsewhere.market) }
        : null,
    };
  }, [rows, commodity, district, state, lat, lng, locations, names]);

  const unit = pickedUnit ?? defaultUnitFor(state);
  const qty = qtyText ?? (unit === "20kg" ? "50" : "10");

  const chooseUnit = useCallback(
    (next: PriceUnit) => {
      if (next === unit) return;
      // Keep the same amount of produce: 50 x 20 kg becomes 10 quintals.
      const current = parseQty(qty);
      if (current > 0) setQtyText(formatQty(convertQty(current, unit, next)));
      setPickedUnit(next);
    },
    [unit, qty],
  );

  return {
    state,
    resolvingState: geo.isLoading,
    rows,
    loading,
    isFetching,
    error,
    refetch,
    commodities,
    commodity,
    chooseCommodity: (name: string) => setPicked({ cropId: selectedCrop?.id ?? "general", name }),
    district,
    report,
    unit,
    chooseUnit,
    qty,
    setQty: setQtyText,
  };
}
