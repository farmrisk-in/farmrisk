"use client";

import React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import RiskChart, { riskColor } from "@/components/ui/riskChart";
import { useRisk } from "@/hooks/useRisk";
import {
  CloudRainWind,
  Flame,
  Zap,
  Wind,
  Snowflake,
  AlertTriangle,
  TriangleAlert,
  Gauge,
} from "lucide-react";
import { useLocationContext } from "@/providers/LocationProvider";
import { useLanguage } from "@/hooks/useLanguage";

// Human-readable labels and Lucide icons for each hazard key — labels are resolved via t at render time
const HAZARD_ICONS: Record<string, React.ReactElement> = {
  heavy_rain: <CloudRainWind />,
  heat_stress: <Flame />,
  lightning: <Zap />,
  wind: <Wind />,
  frost: <Snowflake />,
};

const HAZARD_KEYS = Object.keys(HAZARD_ICONS) as (keyof typeof HAZARD_ICONS)[];

// ------------------------------------------------------------------ skeleton

function RiskSkeleton() {
  return (
    <div className="w-full sm:p-4 bg-card border border-border rounded-xl p-5 pb-2 shadow-sm select-none">
      <div className="flex items-center justify-between mb-3.5">
        <Skeleton className="h-4 w-28 rounded-sm" />
        <Skeleton className="h-4 w-16 rounded-full" />
      </div>
      {/* 2x3 on mobile, 1x6 on tablet/laptop and up */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-3 w-full justify-items-center items-center my-auto">
        {["overall", ...HAZARD_KEYS].map((k) => (
          <div
            key={k}
            className="flex flex-col items-center gap-1.5 w-full max-w-[100px]"
          >
            <Skeleton className="w-full aspect-[100/56] rounded-t-full" />
            <Skeleton className="h-3 w-14 rounded-sm mt-1" />
            <Skeleton className="h-2.5 w-10 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ main

export default function Risk() {
  const { location, isResolving } = useLocationContext();
  const { data, isLoading, isError } = useRisk();
  const { t } = useLanguage();

  if (!location) {
    return (
      <div className="w-full bg-card border border-border rounded-xl p-3.5 shadow-sm min-h-[70px] flex items-center justify-center">
        <span className="text-xs text-muted-foreground font-medium">
          {t.dashboard.noLocationSelected}
        </span>
      </div>
    );
  }

  if (isLoading || isResolving) {
    return <RiskSkeleton />;
  }

  if (isError || !data) {
    return (
      <div className="w-full bg-card border border-border rounded-xl p-3.5 shadow-sm flex items-center gap-2 text-muted-foreground text-xs">
        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" />
        <span>{t.dashboard.agricultureRiskUnavailable}</span>
      </div>
    );
  }

  const overall = data.overall;
  const overallColor = overall ? riskColor(overall.score) : "#718096";
  const overallBand = overall
    ? overall.score >= 80
      ? t.dashboard.hazardBandExtreme
      : overall.score >= 60
        ? t.dashboard.hazardBandHigh
        : overall.score >= 40
          ? t.dashboard.hazardBandModerate
          : overall.score >= 20
            ? t.dashboard.hazardBandLow
            : t.dashboard.hazardBandNoRisk
    : "";

  return (
    <div className="w-full shadow-sm bg-card border border-border rounded-xl p-4 sm:p-5 select-none">
      {/* Header row */}
      <div className="flex items-center gap-2 text-foreground text-xs font-bold uppercase border-b border-border tracking-wider mb-4 pb-2.5">
        <Gauge className="size-4.5" />
        {t.dashboard.agricultureRisk}
      </div>

      <div className="flex flex-col lg:flex-row gap-4 lg:gap-0 lg:items-stretch">
        {/* Overall: soft tint instead of a solid colour banner */}
        {overall && (
          <div
            className="rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 lg:w-[38%] lg:shrink-0 lg:mr-2"
            style={{ backgroundColor: `${overallColor}14` }}
          >
            <div className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-foreground/75">
              {t.dashboard.overall} {t.dashboard.riskLevel}
            </div>
            <div className="mt-2 flex items-center gap-4">
              <OverallGauge score={overall.score} color={overallColor} />
              <div
                className="self-stretch w-px shrink-0"
                style={{ backgroundColor: `${overallColor}66` }}
              />
              <div className="min-w-0">
                <div
                  className="text-2xl sm:text-3xl font-bold leading-tight"
                  style={{ color: overallColor }}
                >
                  {overallBand}
                </div>
                {overall.summary && (
                  <p className="mt-1 text-xs sm:text-sm text-muted-foreground leading-snug">
                    {overall.summary}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Individual hazards: 3 + 2 on phones, one row with dividers from lg */}
        <div className="grid grid-cols-3 lg:grid-cols-5 gap-y-4 lg:gap-0 flex-1 lg:divide-x divide-border items-center">
          {HAZARD_KEYS.map((key) => {
            const hazard = data[key as keyof typeof data] as
              | {
                  score: number;
                  band: string;
                  major_factor: string;
                  reasons: string[];
                }
              | undefined;

            if (!hazard) return null;

            const icon = HAZARD_ICONS[key];
            const label =
              key === "heavy_rain"
                ? t.dashboard.hazardHeavyRain
                : key === "heat_stress"
                  ? t.dashboard.hazardHeatStress
                  : key === "lightning"
                    ? t.dashboard.hazardLightning
                    : key === "wind"
                      ? t.dashboard.hazardWind
                      : key === "frost"
                        ? t.dashboard.hazardFrost
                        : key;

            let customBand: string | undefined;
            let customColor: string | undefined;

            if (key === "lightning") {
              const rawCat = hazard.band;
              if (rawCat === "Severe") {
                customBand = t.dashboard.riskSevere;
                customColor = "#FF040E";
              } else if (rawCat === "High") {
                customBand = t.dashboard.riskHigh;
                customColor = "#FF4116";
              } else if (rawCat === "Moderate") {
                customBand = t.dashboard.riskModerate;
                customColor = "#FF9C04";
              } else if (rawCat === "Low") {
                customBand = t.dashboard.riskLow;
                customColor = "#006045";
              } else {
                customBand = t.dashboard.hazardBandNoRisk;
                customColor = "#718096";
              }
            }

            return (
              <div
                key={key}
                className="flex justify-center px-1 lg:px-2 lg:py-1"
              >
                <RiskChart
                  large
                  icon={icon}
                  title={label}
                  score={hazard.score}
                  band={customBand}
                  color={customColor}
                  major_factor={hazard.major_factor}
                  reasons={hazard.reasons}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Large overall gauge: semi-circle track with the score arc. */
function OverallGauge({ score, color }: { score: number; color: string }) {
  const clamped = Math.max(0, Math.min(100, score ?? 0));
  const rad = ((180 + (clamped / 100) * 180) * Math.PI) / 180;
  const endX = (50 + 36 * Math.cos(rad)).toFixed(2);
  const endY = (50 + 36 * Math.sin(rad)).toFixed(2);
  return (
    <svg viewBox="0 0 100 56" className="w-24 sm:w-32 shrink-0" aria-hidden>
      <path
        d="M 14 50 A 36 36 0 0 1 86 50"
        fill="none"
        stroke={`${color}33`}
        strokeWidth="9"
        strokeLinecap="round"
      />
      {clamped > 0 && (
        <path
          d={`M 14 50 A 36 36 0 0 1 ${endX} ${endY}`}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
