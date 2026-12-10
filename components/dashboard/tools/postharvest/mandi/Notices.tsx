import { AlertTriangle, CloudOff, MapPin, RefreshCw, SearchX } from "lucide-react";
import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import type { MandiT } from "./format";

/** A soft amber heads-up that sits above the numbers. */
export function Notice({ title, children }: { title?: string; children?: ReactNode }) {
  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-200"
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="leading-snug">
        {title && <b>{title} </b>}
        {children}
      </div>
    </div>
  );
}

function Panel({ icon, title, body, action }: { icon: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-muted/20 px-6 py-12 text-center">
      <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
        {icon}
      </div>
      <p className="text-base font-semibold text-foreground">{title}</p>
      {body && <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">{body}</p>}
      {action}
    </div>
  );
}

export function PickStatePanel({ t }: { t: MandiT }) {
  return <Panel icon={<MapPin className="size-6" aria-hidden />} title={t.emptyStateTitle} body={t.emptyStateBody} />;
}

export function NoDataPanel({ title, body }: { title: string; body: string }) {
  return <Panel icon={<SearchX className="size-6" aria-hidden />} title={title} body={body} />;
}

export function ErrorPanel({ t, onRetry }: { t: MandiT; onRetry: () => void }) {
  return (
    <div role="alert">
      <Panel
        icon={<CloudOff className="size-6" aria-hidden />}
        title={t.errorTitle}
        body={t.errorBody}
        action={
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <RefreshCw className="size-4" aria-hidden />
            {t.retry}
          </button>
        }
      />
    </div>
  );
}

export function LoadingSkeleton({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-4" role="status" aria-busy="true" aria-label={label}>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
      <Skeleton className="h-56 rounded-2xl" />
    </div>
  );
}
