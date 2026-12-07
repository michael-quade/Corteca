"use client";

import type { ReactNode } from "react";
import { cn } from "@/web/lib/utils";

/**
 * One drawer in the top-right stack (Network summary, Home QoE): a row that folds / unfolds it,
 * and its content scrolling under the row when open. The stack's height is shared, so both
 * drawers shrink and scroll when they don't fit.
 */
export function SummaryFoldCard({ label, open, onToggle, rowHeight, row, shrink = 1, openMinHeight, children }: {
  label: string;
  open: boolean;
  onToggle: () => void;
  rowHeight: number;
  /** The row's content, left of the fold arrow. Clicks pass through to the fold button, except on
   *  elements marked `pointer-events-auto` (e.g. an (i) button). */
  row: ReactNode;
  /** How fast it gives up height when the stack is too short (higher = sooner). */
  shrink?: number;
  /** Height it keeps while open, however short the stack. */
  openMinHeight?: number;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      style={{ flexShrink: shrink, minHeight: open ? openMinHeight : undefined }}
      className="flex min-h-0 flex-col rounded-xl border border-neutral-200 bg-white shadow-lg"
    >
      <div style={{ minHeight: rowHeight }} className="relative flex flex-shrink-0 items-center gap-2 px-3.5">
        <button
          type="button"
          aria-expanded={open}
          aria-label={label}
          onClick={onToggle}
          title={open ? `Minimise the ${label.toLowerCase()}` : `Show the ${label.toLowerCase()}`}
          className={cn("absolute inset-0 rounded-xl hover:bg-neutral-50", open && "rounded-b-none")}
        />
        <div className="pointer-events-none relative flex min-w-0 flex-1 items-center gap-2">{row}</div>
        <svg
          className={cn("pointer-events-none relative h-4 w-4 flex-shrink-0 text-neutral-500 transition-transform", !open && "-rotate-90")}
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>
      {open && <div className="min-h-0 overflow-y-auto">{children}</div>}
    </section>
  );
}
