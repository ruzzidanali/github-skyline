"use client";

import { errorCopy, type ErrorCode } from "@/lib/skyline/errorCopy";

export function ErrorPanel({ code, onRetry }: { code: ErrorCode; onRetry?: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-sm rounded-2xl border border-black/10 bg-plinth/90 p-6 text-center shadow-sm backdrop-blur">
      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">Skyline unavailable</p>
      <p className="mt-3 font-serif text-2xl font-light">{errorCopy(code)}</p>
      <button
        type="button"
        onClick={() => (onRetry ? onRetry() : window.location.reload())}
        className="mt-5 rounded-full border border-ink/20 px-5 py-2 text-sm transition-colors hover:bg-ink hover:text-paper"
      >
        Try again
      </button>
    </div>
  );
}
