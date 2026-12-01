"use client";

import { useState } from "react";
import { cn } from "@/web/lib/utils";
import { QOE_CAP_MARGIN, qoeTone, type QoeScore } from "@/web/lib/qoeScore";
import type { Selection } from "@/web/lib/topologySelection";
import { QoeDetails } from "./QoeDetails";
import { QoeInfo } from "./QoeInfo";

const TONE_STROKE = { good: "stroke-emerald-500", fair: "stroke-yellow-500", poor: "stroke-red-500", neutral: "stroke-neutral-300" };
const TONE_BAR = { good: "bg-emerald-500", fair: "bg-yellow-500", poor: "bg-red-500", neutral: "bg-neutral-300" };

function Ring({ score }: { score: number | null }) {
  const r = 21, c = 2 * Math.PI * r;
  const filled = score == null ? 0 : (c * score) / 100;
  return (
    <svg width="52" height="52" viewBox="0 0 52 52" className="flex-shrink-0" aria-hidden>
      <circle cx="26" cy="26" r={r} fill="none" strokeWidth="6" className="stroke-neutral-100" />
      <circle
        cx="26" cy="26" r={r} fill="none" strokeWidth="6" strokeLinecap="round"
        strokeDasharray={`${filled} ${c}`} transform="rotate(-90 26 26)" className={TONE_STROKE[qoeTone(score)]}
      />
      <text x="26" y="31" textAnchor="middle" className="fill-neutral-900 text-[15px] font-bold tabular-nums">{score ?? "—"}</text>
    </svg>
  );
}

/**
 * Home QoE score (preview) at the top of the Network summary: total, one bar per dimension,
 * the biggest losses (click = select the device / link) and what wasn't measured.
 */
export function QoeSummary({ qoe, onSelect }: { qoe: QoeScore; onSelect: (s: Selection) => void }) {
  const [details, setDetails] = useState(false);
  const capped = qoe.dimensions.find((d) => d.id === qoe.cappedBy);

  return (
    <div className="space-y-3 border-t border-neutral-100 pt-3">
      <div className="flex items-center gap-3">
        <Ring score={qoe.overall} />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-semibold text-neutral-900">Home QoE</span>
            <span className="rounded-full bg-neutral-100 px-1.5 py-px text-[10px] font-medium uppercase tracking-wide text-neutral-600">Preview</span>
            <QoeInfo qoe={qoe} />
          </div>
          <p className="text-xs text-neutral-500">
            {qoe.overall == null ? "Not enough data yet"
              : capped ? `Limited by ${capped.label.toLowerCase()} (average ${qoe.average})`
              : "Out of 100 · now and recent days"}
          </p>
        </div>
      </div>

      <ul className="space-y-1.5">
        {qoe.dimensions.map((d) => (
          <li
            key={d.id}
            className="grid grid-cols-[6.75rem_1fr_1.75rem] items-center gap-2 text-xs"
            title={d.score == null ? d.notApplicable ?? `Not measured: ${d.missing.join(", ")}` : `Weight ${d.weight}`}
          >
            <span className={cn("truncate", d.id === qoe.cappedBy ? "font-semibold text-neutral-900" : "text-neutral-600")}>
              {d.label}{d.id === qoe.cappedBy && " ◂"}
            </span>
            <span className="h-1.5 overflow-hidden rounded-full bg-neutral-100">
              {d.score != null && <span className={cn("block h-full rounded-full", TONE_BAR[qoeTone(d.score)])} style={{ width: `${Math.max(2, d.score)}%` }} />}
            </span>
            <span className={cn("text-right tabular-nums", d.score == null ? "text-neutral-400" : "font-semibold text-neutral-900")}>
              {d.score ?? "—"}
            </span>
          </li>
        ))}
      </ul>

      {qoe.reasons.length > 0 && (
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

      {qoe.missing.length > 0 && (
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
      {details && <QoeDetails qoe={qoe} capMargin={QOE_CAP_MARGIN} />}
    </div>
  );
}
