"use client";

import { QOE_DIMENSIONS } from "@/web/lib/qoeScore";
import { AIRTIME_SMOOTHING, QOE_ANCHORS, QOE_RULES, describeAnchor, type QoeAnchor } from "@/web/lib/qoeAnchors";

const ANCHORS: QoeAnchor[] = Object.values(QOE_ANCHORS);

/** Every measurement of the Home QoE score with the points that map it to 0–100, by dimension. */
export function QoeRules() {
  return (
    <div className="space-y-2">
      {QOE_DIMENSIONS.map((d) => (
        <div key={d.id}>
          <p className="font-semibold text-neutral-800">
            {d.label} <span className="font-normal text-neutral-500">· weight {d.weight}{d.capsTotal === false && " · never pulls the total down"}</span>
          </p>
          <ul className="mt-0.5 space-y-0.5">
            {QOE_RULES.filter((r) => r.dimension === d.id).map((r) => (
              <li key={r.label} className="text-neutral-600">
                <span className="text-neutral-800">{r.label}</span>: {r.rule}
              </li>
            ))}
            {ANCHORS.filter((a) => a.dimension === d.id).map((a) => (
              <li key={a.label} className="text-neutral-600">
                <span className="text-neutral-800">{a.label}</span>: {describeAnchor(a)}
                {a.note && <span className="text-neutral-500"> ({a.note})</span>}
              </li>
            ))}
            {d.id === "wan" && <li className="text-neutral-500">Speed test: not measured yet</li>}
            {d.id === "clients" && <li className="text-neutral-500">Client disconnects: not measured yet</li>}
            {d.id === "airtime" && <li className="text-neutral-500">{AIRTIME_SMOOTHING}</li>}
          </ul>
        </div>
      ))}
    </div>
  );
}
