// Home QoE score (preview): one 0–100 number per home, the weighted mean of the measured
// dimensions — no cap. Each dimension is the mean of its metrics, scored through fixed points
// (qoeAnchors.ts). A dimension with 30 days of history is split into "(7 days)" and "(30 days)",
// 75% / 25% of its weight; readings from right now sit in the 7-day part.
// Proposal: https://claude.ai/artifact/U7khdwC92HmAeeKpcsRFUb — weights and points are starting
// points, not calibrated yet. Pure: the metrics themselves are in qoeMetrics.ts.

import type { McpNetwork } from "@/web/lib/mcpNetwork";
import type { EventItem } from "@/web/lib/eventItems";
import type { Selection } from "@/web/lib/topologySelection";
import type { ApRadio } from "@/web/lib/wifiRadios";
import type { Member } from "@/web/lib/corteca/types";
import { measureDimensions } from "@/web/lib/qoeMetrics";
import { apUsage, unusedApNotes, type QoeNote } from "@/web/lib/qoeUsage";

export type QoeDimensionId =
  | "availability7" | "availability30" | "wan" | "cloud7" | "cloud30"
  | "backhaul7" | "backhaul30" | "coverage" | "clients" | "airtime";

/** Share of a split dimension's weight that goes to its last 7 days (the rest to 30 days). */
export const RECENT_SHARE = 0.75;
const split = (total: number) => [total * RECENT_SHARE, total * (1 - RECENT_SHARE)];
const [AV7, AV30] = split(25), [CL7, CL30] = split(5), [BH7, BH30] = split(20);

export const QOE_DIMENSIONS: { id: QoeDimensionId; label: string; weight: number; group: string }[] = [
  { id: "availability7", label: "Availability (7 days)", weight: AV7, group: "Availability" },
  { id: "availability30", label: "Availability (30 days)", weight: AV30, group: "Availability" },
  { id: "wan", label: "Internet", weight: 15, group: "Internet" },
  // Corteca management link: losing it doesn't mean the subscriber lost the internet.
  { id: "cloud7", label: "Cloud connection (7 days)", weight: CL7, group: "Cloud connection" },
  { id: "cloud30", label: "Cloud connection (30 days)", weight: CL30, group: "Cloud connection" },
  { id: "backhaul7", label: "Backhaul (7 days)", weight: BH7, group: "Backhaul" },
  { id: "backhaul30", label: "Backhaul (30 days)", weight: BH30, group: "Backhaul" },
  { id: "coverage", label: "Coverage", weight: 15, group: "Coverage" },
  { id: "clients", label: "Clients", weight: 10, group: "Clients" },
  { id: "airtime", label: "Airtime", weight: 10, group: "Airtime" },
];

/** "18.75", "15", "1.25". */
export const formatWeight = (w: number) => String(Math.round(w * 100) / 100);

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
  group: string;
  /** Mean of its metrics; null when nothing was measured. */
  score: number | null;
}

export interface QoeReason {
  text: string;
  dimension: QoeDimensionId;
  /** Points this metric costs the score. All of them add up to 100 − score (± rounding). */
  points: number;
  target: Selection | null;
}

/** Inputs that arrive after the MCP data; the score is "calculating" until all are in. */
export interface QoeProgress {
  done: number;
  total: number;
  /** What is still being read: "events", "internet status", "airtime (read 2 of 3)". */
  waiting: string[];
}

export interface QoeScore {
  /** Weighted mean of the measured dimensions; null when none could be measured. */
  overall: number | null;
  /** Lowest-scoring measured dimension. */
  weakest: QoeDimensionId | null;
  dimensions: QoeDimension[];
  /** Largest losses first. */
  reasons: QoeReason[];
  missing: string[];
  progress: QoeProgress;
  /** Unused Beacons that still misbehave (small after usage weighting, so shown on their own). */
  notes: QoeNote[];
  /** Where the usage weights came from. */
  usageSource: "history" | "now";
}

/** Radio airtime for the score: the median of AIRTIME_READS quick reads of the gateway. */
export interface QoeAirtime {
  state: "loading" | "ready" | "error";
  /** Reads finished so far. */
  reads: number;
  total: number;
  /** AP MAC (lowercase colon form) → radios with median values; null until the reads finish. */
  radios: Record<string, ApRadio[]> | null;
}

export interface QoeInput {
  network: McpNetwork;
  /** The activity-log rows (buildEventItems); null while loading or after a failed read. */
  events: EventItem[] | null;
  eventsState: "loading" | "ready" | "error";
  airtime: QoeAirtime;
  /** Corteca's client history, for usage weights (which clients used which AP in 7 days). */
  clientHistory: { status: "loading" | "ready" | "error"; members: Member[] | null };
  now: number;
}

export function computeQoe(input: QoeInput): QoeScore {
  const history = input.clientHistory.status === "ready" ? input.clientHistory.members : null;
  const usage = apUsage(input.network, history, input.now);
  const measured = measureDimensions(input, usage);
  const notes = unusedApNotes(input.network, input.events, usage, input.now);
  const dimensions: QoeDimension[] = QOE_DIMENSIONS.map((d) => {
    const m = measured[d.id];
    const score = m.metrics.length ? Math.round(m.metrics.reduce((s, x) => s + x.score, 0) / m.metrics.length) : null;
    return { ...d, ...m, score };
  });
  const progress = qoeProgress(input);

  const scored = dimensions.filter((d) => d.score != null);
  const totalWeight = scored.reduce((s, d) => s + d.weight, 0);
  if (!scored.length || !totalWeight) {
    return { overall: null, weakest: null, dimensions, reasons: [], missing: collectMissing(dimensions), progress, notes, usageSource: usage.source };
  }

  const overall = scored.reduce((s, d) => s + d.weight * (d.score as number), 0) / totalWeight;
  const weakest = scored.reduce((a, b) => ((b.score as number) < (a.score as number) ? b : a));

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
    weakest: weakest.id,
    dimensions,
    reasons: reasons.filter((r) => r.points > 0),
    missing: collectMissing(dimensions),
    progress,
    notes,
    usageSource: usage.source,
  };
}

function qoeProgress({ network, eventsState, airtime, clientHistory }: QoeInput): QoeProgress {
  const waiting: string[] = [];
  let done = 0;
  if (eventsState === "loading") waiting.push("events"); else done++;
  if (clientHistory.status === "loading") waiting.push("client history"); else done++;
  if (network.wan === undefined) waiting.push("internet status"); else done++;
  if (airtime.state === "loading") waiting.push(`airtime (read ${Math.min(airtime.reads + 1, airtime.total)} of ${airtime.total})`);
  done += airtime.state === "loading" ? airtime.reads : airtime.total;
  return { done, total: 3 + airtime.total, waiting };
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
