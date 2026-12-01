"use client";

import { cn } from "@/web/lib/utils";
import type { QoeScore } from "@/web/lib/qoeScore";

/** Every metric behind the Home QoE score: what was measured and what it scored, per dimension. */
export function QoeDetails({ qoe, capMargin }: { qoe: QoeScore; capMargin: number }) {
  return (
    <div className="space-y-2.5 rounded-lg bg-neutral-50 p-2.5 text-[11px]">
      {qoe.dimensions.map((d) => (
        <div key={d.id} className="space-y-0.5">
          <p className="flex justify-between font-semibold text-neutral-800">
            <span>{d.label} <span className="font-normal text-neutral-500">· weight {d.weight}</span></span>
            <span className="tabular-nums">{d.score ?? "—"}</span>
          </p>
          {d.metrics.map((m) => (
            <p key={m.label} className="grid grid-cols-[1fr_auto_1.75rem] gap-2 text-neutral-600">
              <span className="min-w-0">{m.label}</span>
              <span className="text-right text-neutral-500">{m.value}</span>
              <span className={cn("text-right tabular-nums", m.score < 60 ? "text-red-700" : "text-neutral-800")}>{m.score}</span>
            </p>
          ))}
          {d.notApplicable && <p className="text-neutral-500">{d.notApplicable}: left out</p>}
          {!d.metrics.length && !d.notApplicable && <p className="text-neutral-500">Not measured: {d.missing.join(", ")}</p>}
        </div>
      ))}
      <p className="border-t border-neutral-200 pt-2 text-neutral-500">
        A dimension is the mean of its metrics; the total is their weighted mean, minus up to 15 when it is more
        than {capMargin} above the weakest (Availability (30 days) and Cloud connection never count as weakest). The (i) next to Home QoE explains every step.
      </p>
    </div>
  );
}
