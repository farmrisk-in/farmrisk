"use client";

import { useCallback, useMemo, useState } from "react";
import { useMandiData } from "@/hooks/useMandiData";
import { useSelectedCrop } from "@/hooks/useSelectedCrop";
import { useLocationContext } from "@/providers/LocationProvider";
import {
  buildReport,
  convertQty,
  defaultUnitFor,
  detectDistrict,
  detectState,
  formatQty,
  listCommodities,
  listDistricts,
  matchCommodity,
  parseQty,
  type PriceUnit,
} from "@/lib/mandi";

/**
 * Everything the Mandi Price screen decides on the farmer's behalf.
 *
 * Nothing here is stored in an effect: state, crop and district start as
 * "auto" (taken from the saved location and selected crop) and only become
 * fixed once the farmer picks something, so there is no flash of a wrong
 * default and no effect chains to go stale.
 */
export function useMandiSelection() {
  const { selectedCrop } = useSelectedCrop();
  const { location } = useLocationContext();

  const [pickedState, setPickedState] = useState<string | null>(null);
  const [pickedCommodity, setPickedCommodity] = useState<string | null>(null);
  const [pickedDistrict, setPickedDistrict] = useState<string | null>(null);
  const [pickedUnit, setPickedUnit] = useState<PriceUnit | null>(null);
  const [qtyText, setQtyText] = useState<string | null>(null);

  const locName = location?.name;
  const locDisplay = location?.displayName;

  const state = pickedState ?? detectState(locDisplay, locName) ?? "";
  const { data: rows, loading, isFetching, error, refetch } = useMandiData(state);

  const commodities = useMemo(() => listCommodities(rows), [rows]);
  const commodity = useMemo(() => {
    if (pickedCommodity && commodities.some((c) => c.name === pickedCommodity)) {
      return pickedCommodity;
    }
    const fromCrop =
      selectedCrop && selectedCrop.id !== "general"
        ? matchCommodity(commodities, selectedCrop.name, selectedCrop.id)
        : null;
    return fromCrop ?? commodities[0]?.name ?? "";
  }, [pickedCommodity, commodities, selectedCrop]);

  const districts = useMemo(() => listDistricts(rows, commodity), [rows, commodity]);
  const district = useMemo(() => {
    if (pickedDistrict !== null) return districts.includes(pickedDistrict) ? pickedDistrict : "";
    return detectDistrict(districts, locDisplay, locName) ?? "";
  }, [pickedDistrict, districts, locDisplay, locName]);

  const report = useMemo(
    () => (commodity ? buildReport(rows, { commodity, district }) : null),
    [rows, commodity, district],
  );

  const unit = pickedUnit ?? defaultUnitFor(state);
  const qty = qtyText ?? (unit === "20kg" ? "50" : "10");

  const chooseState = useCallback((next: string) => {
    setPickedState(next);
    setPickedDistrict(null);
  }, []);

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
    chooseState,
    rows,
    loading,
    isFetching,
    error,
    refetch,
    commodities,
    commodity,
    chooseCommodity: setPickedCommodity,
    districts,
    district,
    chooseDistrict: setPickedDistrict,
    report,
    unit,
    chooseUnit,
    qty,
    setQty: setQtyText,
  };
}
