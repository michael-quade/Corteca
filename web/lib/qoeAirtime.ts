// Home QoE: the Airtime dimension, from the median of a few quick reads of the gateway's radios
// (useAirtimeSamples). Split out of qoeMetrics.ts, which holds the other dimensions.

import type { McpAccessPoint, McpNetwork } from "@/web/lib/mcpNetwork";
import type { MeasuredDimension, QoeAirtime, QoeMetric } from "@/web/lib/qoeScore";
import { QOE_ANCHORS as A, scoreBy } from "@/web/lib/qoeAnchors";

const colon = (mac: string) => mac.toLowerCase().replace(/-/g, ":");
const apName = (ap: McpAccessPoint) => ap.nickname || (ap.role === "root" ? "Gateway" : ap.model || ap.mac);

// ── Airtime: busiest radio, other networks, noise (gateway Data Elements) ───────
// Scored from the gateway's EWMA averages where it reports them: the instant values jump between
// reads (noise −91 ↔ −69 dBm 15 s apart on A8-FB-40-AE-F5-C3), and one spike could cap the total.

export function airtime(network: McpNetwork, sampled: QoeAirtime): MeasuredDimension {
  if (sampled.state === "loading") {
    return { metrics: [], missing: [`airtime (read ${Math.min(sampled.reads + 1, sampled.total)} of ${sampled.total})`] };
  }
  // Median of the quick reads; if every read failed, the gateway read the diagram already has.
  const radiosOf = (ap: McpAccessPoint) => (sampled.radios ? sampled.radios[colon(ap.mac)] : ap.radios) ?? [];
  const radios = network.aps.filter((a) => a.online).flatMap((ap) => radiosOf(ap).map((r) => ({ ap, r })));
  if (!radios.length) return { metrics: [], missing: ["radio airtime (gateway read)"] };
  const metrics: QoeMetric[] = [];
  const top = <T,>(xs: T[], v: (x: T) => number | null) =>
    xs.filter((x) => v(x) != null).sort((a, b) => (v(b) as number) - (v(a) as number))[0];
  const where = (x: { ap: McpAccessPoint; r: { band: string } }) => `${apName(x.ap)} ${x.r.band}`;

  const busyOf = (x: (typeof radios)[number]) => x.r.utilizationAvg ?? x.r.utilization;
  const busy = top(radios, busyOf);
  if (busy) {
    const v = Math.round(busyOf(busy) as number);
    metrics.push({
      label: A.busyRadio.label, value: `${v}% · ${where(busy)}`, score: scoreBy(A.busyRadio, v),
      reason: v > 40 ? `${where(busy)} radio ${v}% busy` : undefined, target: { kind: "ap", id: busy.ap.mac },
    });
  }
  const otherOf = (x: (typeof radios)[number]) => x.r.receiveOtherAvg ?? x.r.receiveOther;
  const other = top(radios, otherOf);
  if (other) {
    const v = Math.round(otherOf(other) as number);
    metrics.push({
      label: A.otherNetworks.label, value: `${v}% · ${where(other)}`, score: scoreBy(A.otherNetworks, v),
      reason: v > 0 ? `Other networks take ${v}% of ${where(other)} airtime` : undefined, target: { kind: "ap", id: other.ap.mac },
    });
  }
  const noiseOf = (x: (typeof radios)[number]) => x.r.noiseDbmAvg ?? x.r.noiseDbm;
  const noise = top(radios, noiseOf);
  if (noise) {
    const v = Math.round(noiseOf(noise) as number);
    metrics.push({
      label: A.noise.label, value: `${v} dBm · ${where(noise)}`, score: scoreBy(A.noise, v),
      reason: v > -95 ? `Noise ${v} dBm on ${where(noise)}` : undefined, target: { kind: "ap", id: noise.ap.mac },
    });
  }
  return { metrics, missing: [] };
}
