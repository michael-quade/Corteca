"use client";

import { useState } from "react";
import { cn } from "@/web/lib/utils";
import { formatWeight, qoeTone, type QoeDimension, type QoeScore } from "@/web/lib/qoeScore";
import type { Selection } from "@/web/lib/topologySelection";
import { QoeDetails } from "./QoeDetails";
import { QoeInfo } from "./QoeInfo";

const TONE_STROKE = { good: "stroke-emerald-500", fair: "stroke-yellow-500", poor: "stroke-red-500", neutral: "stroke-neutral-300" };
const TONE_BAR = { good: "bg-emerald-500", fair: "bg-yellow-500", poor: "bg-red-500", neutral: "bg-neutral-300" };

const R = 21, C = 2 * Math.PI * R;

/** The score ring; while inputs are still arriving, a spinning arc and no number. */
export function QoeRing({ score, calculating, size = 52 }: { score: number | null; calculating: boolean; size?: number }) {
  const filled = score == null || calculating ? 0 : (C * score) / 100;
  return (
    <svg width={size} height={size} viewBox="0 0 52 52" className="flex-shrink-0" aria-hidden>
      <circle cx="26" cy="26" r={R} fill="none" strokeWidth="6" className="stroke-neutral-100" />
      {calculating ? (
        <g className="origin-center animate-spin [animation-duration:1.1s] [transform-box:fill-box]">
          <circle cx="26" cy="26" r={R} fill="none" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${C / 4} ${C}`} className="stroke-blue-600" />
        </g>
      ) : (
        <circle
          cx="26" cy="26" r={R} fill="none" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={`${filled} ${C}`} transform="rotate(-90 26 26)" className={TONE_STROKE[qoeTone(score)]}
        />
      )}
      <text x="26" y="31" textAnchor="middle" className={cn("text-[15px] font-bold tabular-nums", calculating ? "fill-neutral-400" : "fill-neutral-900")}>
        {calculating ? "…" : score ?? "—"}
      </text>
    </svg>
  );
}

function DimensionBar({ d, label, indent }: { d: QoeDimension; label: string; indent: boolean }) {
  return (
    <div
      className={cn("grid items-center gap-2 text-xs", indent ? "grid-cols-[6.75rem_1fr_1.75rem] pl-3" : "grid-cols-[7.5rem_1fr_1.75rem]")}
      title={d.score == null ? d.notApplicable ?? `Not measured: ${d.missing.join(", ")}` : `Weight ${formatWeight(d.weight)}`}
    >
      <span className="truncate text-neutral-600">{label}</span>
      <span className="h-1.5 overflow-hidden rounded-full bg-neutral-100">
        {d.score != null && <span className={cn("block h-full rounded-full", TONE_BAR[qoeTone(d.score)])} style={{ width: `${Math.max(2, d.score)}%` }} />}
      </span>
      <span className={cn("text-right tabular-nums", d.score == null ? "text-neutral-400" : "font-semibold text-neutral-900")}>
        {d.score ?? "—"}
      </span>
    </div>
  );
}

/**
 * The Home QoE drawer's row (folded and open): score ring, title and one line about the score —
 * while events, the WAN read or the airtime reads are still arriving, the ring spins and the
 * line says what it is waiting for, over a progress bar.
 */
export function QoeHeadline({ qoe }: { qoe: QoeScore }) {
  const { done, total, waiting } = qoe.progress;
  const calculating = waiting.length > 0;
  const weakest = qoe.dimensions.find((d) => d.id === qoe.weakest);
  return (
    <>
      <QoeRing score={qoe.overall} calculating={calculating} size={36} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="text-sm font-semibold text-neutral-900">Home QoE</span>
          <span className="rounded-full bg-neutral-100 px-1.5 py-px text-[10px] font-medium uppercase tracking-wide text-neutral-600">Preview</span>
        </span>
        {calculating ? (
          <span className="block space-y-0.5" role="status" aria-live="polite">
            <span className="block truncate text-xs text-neutral-500">Calculating · {waiting.join(", ")}</span>
            <span
              className="block h-1 overflow-hidden rounded-full bg-neutral-100"
              role="progressbar" aria-label="Home QoE inputs read" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}
            >
              <span className="block h-full rounded-full bg-blue-600 transition-[width] duration-500" style={{ width: `${(100 * done) / total}%` }} />
            </span>
          </span>
        ) : (
          <span className="block truncate text-xs text-neutral-500">
            {qoe.overall == null ? "Not enough data yet"
              : weakest ? `Weakest: ${weakest.label.toLowerCase()} at ${weakest.score}`
              : "All dimensions measured"}
          </span>
        )}
      </span>
    </>
  );
}

/**
 * The open Home QoE drawer: one bar per dimension, the biggest losses (click = select the device /
 * link), notes, what wasn't measured, and every metric on request.
 */
export function QoeSummary({ qoe, onSelect }: { qoe: QoeScore; onSelect: (s: Selection) => void }) {
  const [details, setDetails] = useState(false);
  const calculating = qoe.progress.waiting.length > 0;

  return (
    <div className="space-y-3">
      <p className="flex items-center gap-1.5 text-[11px] text-neutral-500">
        Weighted average of the dimensions below <QoeInfo qoe={qoe} />
      </p>

      <ul className="space-y-1.5">
        {qoe.dimensions.map((d, i) => {
          // A split dimension shows its group once, then indented "7 days" / "30 days" rows.
          const split = qoe.dimensions.filter((x) => x.group === d.group).length > 1;
          const first = split && qoe.dimensions[i - 1]?.group !== d.group;
          return (
            <li key={d.id} className="space-y-1.5">
              {first && <p className="text-xs text-neutral-600">{d.group}</p>}
              <DimensionBar d={d} label={split ? d.label.replace(/^.*\((.+)\)$/, "$1") : d.label} indent={split} />
            </li>
          );
        })}
      </ul>

      {!calculating && qoe.reasons.length > 0 && (
        <div className="space-y-1">
          <p className="text-[11px] font-semibold text-neutral-700">Biggest losses</p>
          {qoe.reasons.slice(0, 3).map((r) => (
            <button
              key={`${r.dimension}:${r.text}`}
              type="button"
              disabled={!r.target}
              onClick={() => r.target && onSelect(r.target)}
              className="grid w-full grid-cols-[2rem_1fr] gap-1.5 rounded-md px-1 py-0.5 text-left text-xs enabled:hover:bg-neutral-100"
            >
              <span className="font-semibold tabular-nums text-red-700">−{r.points}</span>
              <span className={r.target ? "text-blue-600" : "text-neutral-700"}>{r.text}</span>
            </button>
          ))}
        </div>
      )}

      {!calculating && qoe.notes.length > 0 && (
        <div className="space-y-1">
          {qoe.notes.map((n) => (
            <button
              key={n.target.id}
              type="button"
              onClick={() => onSelect(n.target)}
              className="w-full rounded-md bg-yellow-50 px-2 py-1 text-left text-[11px] text-yellow-900 ring-1 ring-yellow-200 hover:bg-yellow-100"
            >
              {n.text}
            </button>
          ))}
        </div>
      )}

      {!calculating && qoe.missing.length > 0 && (
        <p className="text-[11px] text-neutral-500">Not measured: {qoe.missing.join(", ")}.</p>
      )}

      <button
        type="button"
        aria-expanded={details}
        onClick={() => setDetails((v) => !v)}
        className="text-[11px] font-medium text-blue-600 hover:text-blue-700"
      >
        {details ? "Hide how it's worked out" : "How it's worked out"}
      </button>
      {details && <QoeDetails qoe={qoe} />}
    </div>
  );
}
