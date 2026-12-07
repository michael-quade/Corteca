"use client";

import type { ReactNode } from "react";
import { cn } from "@/web/lib/utils";

/**
 * One drawer in the top-right stack (Network summary, Home QoE): a row that folds / unfolds it,
 * and its content scrolling under the row when open. The stack's height is shared, so both
 * drawers shrink and scroll when they don't fit.
 */
export function SummaryFoldCard({ label, open, onToggle, rowHeight, row, children }: {
  label: string;
  open: boolean;
  onToggle: () => void;
  rowHeight: number;
  /** The row's content, left of the fold arrow. */
  row: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-label={label} className="flex min-h-0 flex-shrink flex-col rounded-xl border border-neutral-200 bg-white shadow-lg">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        title={open ? `Minimise the ${label.toLowerCase()}` : `Show the ${label.toLowerCase()}`}
        style={{ minHeight: rowHeight }}
        className={cn("flex w-full flex-shrink-0 items-center gap-2 rounded-xl px-3.5 text-left hover:bg-neutral-50", open && "rounded-b-none")}
      >
        {row}
        <svg
          className={cn("h-4 w-4 flex-shrink-0 text-neutral-500 transition-transform", !open && "-rotate-90")}
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && <div className="min-h-0 overflow-y-auto">{children}</div>}
    </section>
  );
}
