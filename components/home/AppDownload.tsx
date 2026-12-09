"use client";

import { QRCodeSVG } from "qrcode.react";
import { useLanguage } from "@/hooks/useLanguage";

const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=in.farmrisk.app&hl=en";

/** Google Play triangle mark (simplified four-colour logo). */
function PlayMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={className} aria-hidden="true">
      <path fill="#00d7fe" d="M48 59v394c0 8 5 15 12 19L276 256 60 40c-7 4-12 11-12 19z" />
      <path fill="#00f076" d="M345 188 120 28c-14-8-27-7-38 2l194 226 69-68z" />
      <path fill="#ff3a44" d="M345 324 276 256 82 482c11 9 24 10 38 2l225-160z" />
      <path fill="#ffd400" d="m459 227-114-65-69 94 69 68 114-65c20-12 20-31 0-32z" />
    </svg>
  );
}

/** "Get it on Google Play" button + QR code for the Android app. */
export function AppDownload() {
  const { t } = useLanguage();
  return (
    <div className="flex flex-row flex-wrap items-center gap-5">
      <a
        href={PLAY_STORE_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Get FarmRisk on Google Play"
        className="inline-flex items-center gap-3 rounded-xl bg-black px-5 py-2.5 text-white ring-1 ring-white/30 transition-transform hover:scale-[1.03] active:scale-95"
      >
        <PlayMark className="h-8 w-8" />
        <span className="flex flex-col items-start leading-tight text-left">
          <span className="text-[10px] font-medium uppercase tracking-wide">
            {t.solution.getItOn}
          </span>
          <span className="text-xl font-semibold">Google Play</span>
        </span>
      </a>

      <div className="hidden sm:block h-12 w-px bg-white/40" />

      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-white p-1.5 shadow-sm">
          <QRCodeSVG
            value={PLAY_STORE_URL}
            size={80}
            level="M"
            title="FarmRisk on Google Play"
          />
        </div>
        <p className="max-w-[9rem] text-left text-sm font-medium leading-snug text-white">
          {t.solution.scanToDownload}
        </p>
      </div>
    </div>
  );
}
