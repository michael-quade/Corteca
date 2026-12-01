// Home QoE score (preview): one 0–100 number per home from eight dimensions, each the mean of
// metrics scored through fixed points (qoeAnchors.ts). The total is the weighted mean of the
// measured dimensions, pulled down towards the weakest dimension + QOE_CAP_MARGIN by at most
// QOE_MAX_PULL points (dimensions with `capsTotal: false` — Availability (30 days), Cloud connection — never pull it).
// No internet is the exception: the total is then at most QOE_CAP_MARGIN.
// Proposal: https://claude.ai/artifact/U7khdwC92HmAeeKpcsRFUb — weights and anchors are starting
// points, not calibrated yet. Pure: the metrics themselves are in qoeMetrics.ts.

import type { McpNetwork } from "@/web/lib/mcpNetwork";
import type { EventItem } from "@/web/lib/eventItems";
import type { Selection } from "@/web/lib/topologySelection";
import { measureDimensions } from "@/web/lib/qoeMetrics";

export type QoeDimensionId = "availability7" | "availability30" | "wan" | "cloud" | "backhaul" | "coverage" | "clients" | "airtime";

export const QOE_DIMENSIONS: { id: QoeDimensionId; label: string; weight: number; capsTotal?: false }[] = [
  // Availability 25 in all, recent days weighing most. The 30-day view is history: it counts in
  // the average but never pulls the total down (a Beacon that was flaky three weeks ago and has
  // been fine since shouldn't hold the score down).
  { id: "availability7", label: "Availability (7 days)", weight: 20 },
  { id: "availability30", label: "Availability (30 days)", weight: 5, capsTotal: false },
  { id: "wan", label: "Internet", weight: 15 },
  // Corteca management link: losing it doesn't mean the subscriber lost the internet, so it
  // counts a little and never caps the total.
  { id: "cloud", label: "Cloud connection", weight: 5, capsTotal: false },
  { id: "backhaul", label: "Backhaul", weight: 20 },
  { id: "coverage", label: "Coverage", weight: 15 },
  { id: "clients", label: "Clients", weight: 10 },
  { id: "airtime", label: "Airtime", weight: 10 },
];

/** The total aims to be at most this far above the weakest measured dimension… */
export const QOE_CAP_MARGIN = 15;
/** …but the weakest dimension takes at most this many points off the average. */
export const QOE_MAX_PULL = 15;

export interface QoeMetric {
  label: string;
  /** What was measured, as shown ("2 in 30 days", "17% of 6"). */
  value: string;
  score: number;
  /** Why points were lost, naming the device / link to look at; only when score < 100. */
  reason?: string;
  target?: Selection | null;
}

/** A dimension as measured: metrics, or why there are none. */
export interface MeasuredDimension {
  metrics: QoeMetric[];
  /** Inputs not read (yet): "events loading", "speed test". Listed under the score. */
  missing: string[];
  /** Why the dimension doesn't apply to this home ("Single access point"); not "missing". */
  notApplicable?: string;
}

export interface QoeDimension extends MeasuredDimension {
  id: QoeDimensionId;
  label: string;
  weight: number;
  capsTotal?: false;
  /** Mean of its metrics; null when nothing was measured. */
  score: number | null;
}

export interface QoeReason {
  text: string;
  dimension: QoeDimensionId;
  /** Points of the weighted average this metric costs (before the cap). */
  points: number;
  target: Selection | null;
}

export interface QoeScore {
  /** Capped total; null when no dimension could be measured. */
  overall: number | null;
  /** Weighted average before the cap. */
  average: number | null;
  /** The dimension that pulled the total below the average, when the cap applied. */
  cappedBy: QoeDimensionId | null;
  /** Points the cap took off the average (rounded). */
  pull: number;
  /** Internet down now: the total is held to QOE_CAP_MARGIN. */
  internetDown: boolean;
  dimensions: QoeDimension[];
  /** Largest losses first. */
  reasons: QoeReason[];
  missing: string[];
}

export interface QoeInput {
  network: McpNetwork;
  /** The activity-log rows (buildEventItems); null while loading or after a failed read. */
  events: EventItem[] | null;
  eventsState: "loading" | "ready" | "error";
  now: number;
}

export function computeQoe(input: QoeInput): QoeScore {
  const measured = measureDimensions(input);
  const dimensions: QoeDimension[] = QOE_DIMENSIONS.map((d) => {
    const m = measured[d.id];
    const score = m.metrics.length ? Math.round(m.metrics.reduce((s, x) => s + x.score, 0) / m.metrics.length) : null;
    return { ...d, ...m, score };
  });

  const scored = dimensions.filter((d) => d.score != null);
  const totalWeight = scored.reduce((s, d) => s + d.weight, 0);
  if (!scored.length || !totalWeight) {
    return { overall: null, average: null, cappedBy: null, pull: 0, internetDown: false, dimensions, reasons: [], missing: collectMissing(dimensions) };
  }

  const average = scored.reduce((s, d) => s + d.weight * (d.score as number), 0) / totalWeight;
  const weakest = capDimension(scored);
  // Internet's only metric once it is down is "connected now" = 0.
  const internetDown = scored.some((d) => d.id === "wan" && d.score === 0);
  const pull = weakest && !internetDown
    ? Math.min(QOE_MAX_PULL, Math.max(0, average - ((weakest.score as number) + QOE_CAP_MARGIN)))
    : 0;
  const overall = internetDown ? Math.min(average, QOE_CAP_MARGIN) : average - pull;

  const reasons: QoeReason[] = [];
  for (const d of scored) {
    for (const m of d.metrics) {
      if (m.score >= 100 || !m.reason) continue;
      const points = ((100 - m.score) / d.metrics.length) * (d.weight / totalWeight);
      reasons.push({ text: m.reason, dimension: d.id, points: Math.round(points), target: m.target ?? null });
    }
  }
  reasons.sort((a, b) => b.points - a.points);

  return {
    overall: Math.round(overall),
    average: Math.round(average),
    cappedBy: internetDown ? "wan" : pull > 0 && weakest ? weakest.id : null,
    pull: Math.round(average) - Math.round(overall),
    internetDown,
    dimensions,
    reasons: reasons.filter((r) => r.points > 0),
    missing: collectMissing(dimensions),
  };
}

/** The weakest scored dimension that may pull the total down. */
export function capDimension(scored: QoeDimension[]): QoeDimension | null {
  return scored.filter((d) => d.capsTotal !== false)
    .reduce<QoeDimension | null>((a, b) => (!a || (b.score as number) < (a.score as number) ? b : a), null);
}

function collectMissing(dimensions: QoeDimension[]): string[] {
  return [...new Set(dimensions.flatMap((d) => d.missing))];
}

/** Lowest score shown green / yellow; below `fair` is red. */
export const QOE_TONE = { good: 80, fair: 60 };

/** Status tone for a 0–100 score (colour only; no rating words until the team decides on labels). */
export function qoeTone(score: number | null): "good" | "fair" | "poor" | "neutral" {
  if (score == null) return "neutral";
  return score >= QOE_TONE.good ? "good" : score >= QOE_TONE.fair ? "fair" : "poor";
}
