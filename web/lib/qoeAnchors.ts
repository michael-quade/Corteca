// Home QoE: how every measurement maps to 0–100. qoeMetrics.ts scores with these and the score's
// (i) explanation (QoeInfo / QoeRules) lists them, so the two can't drift apart.

import type { QoeDimensionId } from "@/web/lib/qoeScore";

export type AnchorUnit = "share" | "count" | "percent" | "Mbps" | "dBm";

export interface QoeAnchor {
  dimension: QoeDimensionId;
  label: string;
  /**
   * [value, score] points from best to worst, joined by straight lines; better than the first
   * point keeps its score, worse than the last keeps the last score.
   */
  points: [number, number][];
  unit: AnchorUnit;
  /** What is counted / left out. */
  note?: string;
}

const GATEWAY_NOTE = "the gateway down; outages that are only a remotely requested reboot, or happen during a firmware upgrade, don't count";
const BEACON_NOTE = "average over Beacons weighted by the clients each serves; a Beacon that went down with the gateway counts once, on the gateway; outages during a firmware upgrade (its own or the gateway's) don't count";
const CLOUD_NOTE = "the gateway lost its connection to Corteca while the home stayed up; the internet may or may not have been down";
const REBOOT_NOTE = "counts power cycles, reboots from the device's button and crashes; reboots asked for from the console, app or operator, and the reboots of a firmware upgrade, don't count; a Beacon's reboots weighted by its use";

export const QOE_ANCHORS = {
  apsOffline: { dimension: "availability7", label: "Access points offline now", points: [[0, 100], [0.5, 0]], unit: "share", note: "share of APs, weighted by the clients each serves" },
  gatewayOutages7: { dimension: "availability7", label: "Gateway outages, 7 days", points: [[0, 100], [2, 0]], unit: "count", note: GATEWAY_NOTE },
  beaconOutages7: { dimension: "availability7", label: "Beacon outages per Beacon, 7 days", points: [[0, 100], [5, 0]], unit: "count", note: BEACON_NOTE },
  reboots7: { dimension: "availability7", label: "Reboots not requested remotely, 7 days", points: [[0, 100], [2, 0]], unit: "count", note: REBOOT_NOTE },
  gatewayOutages30: { dimension: "availability30", label: "Gateway outages, 30 days", points: [[0, 100], [4, 0]], unit: "count", note: GATEWAY_NOTE },
  beaconOutages30: { dimension: "availability30", label: "Beacon outages per Beacon, 30 days", points: [[0, 100], [15, 0]], unit: "count", note: BEACON_NOTE },
  reboots30: { dimension: "availability30", label: "Reboots not requested remotely, 30 days", points: [[0, 100], [5, 0]], unit: "count", note: REBOOT_NOTE },
  cloudDrops7: { dimension: "cloud7", label: "Cloud disconnections, 7 days", points: [[0, 100], [5, 0]], unit: "count", note: CLOUD_NOTE },
  cloudDrops30: { dimension: "cloud30", label: "Cloud disconnections, 30 days", points: [[0, 100], [20, 0]], unit: "count", note: CLOUD_NOTE },
  backhaulBad7: { dimension: "backhaul7", label: "Backhaul went bad, 7 days", points: [[0, 100], [20, 0]], unit: "count", note: "per wireless Beacon, weighted by the clients behind it; not during a firmware upgrade of the Beacon or the gateway" },
  backhaulBad30: { dimension: "backhaul30", label: "Backhaul went bad, 30 days", points: [[0, 100], [60, 0]], unit: "count", note: "per wireless Beacon, weighted by the clients behind it; not during a firmware upgrade of the Beacon or the gateway" },
  ethernetRate: { dimension: "backhaul7", label: "Slowest Ethernet backhaul", points: [[1000, 100], [100, 75], [10, 0]], unit: "Mbps" },
  weakClients: {
    dimension: "coverage", label: "WiFi clients below −70 dBm", points: [[0, 100], [1, 0]], unit: "share",
    note: "the score is the share of WiFi clients at −70 dBm or better",
  },
  slowBand: {
    dimension: "clients", label: "Clients on a slower band than they support", points: [[0, 100], [1, 0]], unit: "share",
    note: "client and its AP both support a faster band on that SSID",
  },
  busyRadio: { dimension: "airtime", label: "Busiest radio", points: [[40, 100], [80, 0]], unit: "percent", note: "airtime in use: each AP's busiest radio, APs weighted by their clients" },
  otherNetworks: {
    dimension: "airtime", label: "Airtime taken by other networks", points: [[0, 100], [100, 0]], unit: "percent",
    note: "each AP's highest radio, APs weighted by their clients; score = 100 − that share",
  },
  noise: { dimension: "airtime", label: "Highest noise floor", points: [[-95, 100], [-80, 0]], unit: "dBm", note: "each AP's noisiest radio, APs weighted by their clients" },
} satisfies Record<string, QoeAnchor>;

/** Shown with the airtime metrics in the (i) explanation. */
export const AIRTIME_SMOOTHING = "All three are the median of 3 reads of the gateway a few seconds apart, each its smoothed (EWMA) value where it reports one: a single reading jumps (noise by up to 20 dB within seconds).";

/** Corteca's backhaul rating as a score; a dimension's rating metric is the mean over wireless links. */
export const BACKHAUL_RATING: Record<string, number> = { good: 100, fair: 60, poor: 20 };

/** Measurements that aren't a line through points. */
export const QOE_RULES: { dimension: QoeDimensionId; label: string; rule: string }[] = [
  { dimension: "wan", label: "Internet connection now", rule: "Connected = 100, anything else = 0 (when down, Internet is only this measurement)" },
  { dimension: "backhaul7", label: "Backhaul rating now", rule: "Corteca's rating per wireless link: good 100 · fair 60 · poor 20, averaged over the links" },
];

/** Score of `value` on the line through `points` ([value, score], best first), clamped at both ends. */
export function interpolate(points: [number, number][], value: number): number {
  const [first, last] = [points[0], points[points.length - 1]];
  const rising = last[0] > first[0];
  const before = (a: number, b: number) => (rising ? a <= b : a >= b);
  if (before(value, first[0])) return first[1];
  for (let i = 1; i < points.length; i++) {
    const [v0, s0] = points[i - 1], [v1, s1] = points[i];
    if (before(value, v1)) return Math.round(s0 + ((value - v0) / (v1 - v0)) * (s1 - s0));
  }
  return last[1];
}

export const scoreBy = (a: QoeAnchor, value: number) => interpolate(a.points, value);

export function formatAnchor(a: QoeAnchor, v: number): string {
  switch (a.unit) {
    case "share": return `${Math.round(v * 100)}%`;
    case "percent": return `${v}%`;
    case "Mbps": return v >= 1000 ? `${v / 1000} Gbps` : `${v} Mbps`;
    case "dBm": return `${v} dBm`;
    default: return String(v);
  }
}

/** "100 at 1 Gbps, 75 at 100 Mbps, 0 at 10 Mbps". */
export const describeAnchor = (a: QoeAnchor) => a.points.map(([v, s]) => `${s} at ${formatAnchor(a, v)}`).join(", ");
