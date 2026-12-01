// Home QoE: the Airtime dimension, from the median of a few quick reads of the gateway's radios
// (useAirtimeSamples). Split out of qoeMetrics.ts, which holds the other dimensions.

import type { McpAccessPoint, McpNetwork } from "@/web/lib/mcpNetwork";
import type { ApRadio } from "@/web/lib/wifiRadios";
import type { MeasuredDimension, QoeAirtime, QoeMetric } from "@/web/lib/qoeScore";
import { QOE_ANCHORS as A, scoreBy, type QoeAnchor } from "@/web/lib/qoeAnchors";
import { usageWeights, type ApUsage } from "@/web/lib/qoeUsage";

const colon = (mac: string) => mac.toLowerCase().replace(/-/g, ":");
const norm = (mac: string) => mac.toUpperCase().replace(/:/g, "-");
const apName = (ap: McpAccessPoint) => ap.nickname || (ap.role === "root" ? "Gateway" : ap.model || ap.mac);

// ── Airtime: busiest radio, other networks, noise (gateway Data Elements) ───────
// Each measurement is taken per AP (its worst radio), scored, then averaged over the APs weighted
// by the clients on each (qoeUsage.ts), so a noisy radio on an unused Beacon costs little.

type Radio = { ap: McpAccessPoint; r: ApRadio };

export function airtime(network: McpNetwork, sampled: QoeAirtime, usage: ApUsage): MeasuredDimension {
  if (sampled.state === "loading") {
    return { metrics: [], missing: [`airtime (read ${Math.min(sampled.reads + 1, sampled.total)} of ${sampled.total})`] };
  }
  // Median of the quick reads; if every read failed, the gateway read the diagram already has.
  const radiosOf = (ap: McpAccessPoint) => (sampled.radios ? sampled.radios[colon(ap.mac)] : ap.radios) ?? [];
  const radios: Radio[] = network.aps.filter((a) => a.online).flatMap((ap) => radiosOf(ap).map((r) => ({ ap, r })));
  if (!radios.length) return { metrics: [], missing: ["radio airtime (gateway read)"] };

  const metrics = [
    measure(radios, usage, A.busyRadio, (r) => r.utilizationAvg ?? r.utilization, "%",
      (v, w) => (v > 40 ? `${w} radio ${v}% busy` : undefined)),
    measure(radios, usage, A.otherNetworks, (r) => r.receiveOtherAvg ?? r.receiveOther, "%",
      (v, w) => (v > 0 ? `Other networks take ${v}% of ${w} airtime` : undefined)),
    measure(radios, usage, A.noise, (r) => r.noiseDbmAvg ?? r.noiseDbm, " dBm",
      (v, w) => (v > -95 ? `Noise ${v} dBm on ${w}` : undefined)),
  ].filter((m): m is QoeMetric => !!m);
  return { metrics, missing: [] };
}

function measure(
  radios: Radio[], usage: ApUsage, anchor: QoeAnchor, valueOf: (r: ApRadio) => number | null, unit: string,
  reasonOf: (v: number, where: string) => string | undefined,
): QoeMetric | null {
  // Each AP's worst radio for this measurement.
  const worstPerAp = new Map<string, { x: Radio; v: number }>();
  for (const x of radios) {
    const v = valueOf(x.r);
    if (v == null) continue;
    const cur = worstPerAp.get(x.ap.mac);
    const worse = anchor.points[0][0] < anchor.points[anchor.points.length - 1][0] ? v > (cur?.v ?? -Infinity) : v < (cur?.v ?? Infinity);
    if (!cur || worse) worstPerAp.set(x.ap.mac, { x, v: Math.round(v) });
  }
  const per = [...worstPerAp.values()];
  if (!per.length) return null;
  const w = usageWeights(per.map((p) => p.x.ap.mac), usage, "own");
  const scored = per.map((p) => ({ ...p, score: scoreBy(anchor, p.v), weight: w.get(norm(p.x.ap.mac)) ?? 0 }));
  const score = Math.round(scored.reduce((s, p) => s + p.weight * p.score, 0));
  // Name the AP costing the most points (score loss × its weight), not just the worst reading.
  const costliest = scored.reduce((a, b) => ((100 - b.score) * b.weight > (100 - a.score) * a.weight ? b : a));
  const where = `${apName(costliest.x.ap)} ${costliest.x.r.band}`;
  const unused = (usage.own.get(norm(costliest.x.ap.mac)) ?? 0) === 0 ? " (no clients on it in 7 days)" : "";
  const reason = reasonOf(costliest.v, where);
  return {
    label: anchor.label,
    value: `${costliest.v}${unit} · ${where}${per.length > 1 ? " (APs weighted by use)" : ""}`,
    score,
    reason: reason && costliest.score < 100 ? reason + unused : undefined,
    target: { kind: "ap", id: costliest.x.ap.mac },
  };
}
