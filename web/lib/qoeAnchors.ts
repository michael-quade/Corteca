// Home QoE: the good (100) / bad (0) anchor of every measurement. qoeMetrics.ts scores with these
// and the score's (i) explanation (QoeInfo) lists them, so the two can't drift apart.

import type { QoeDimensionId } from "@/web/lib/qoeScore";

export type AnchorUnit = "share" | "count" | "percent" | "Mbps" | "dBm";

export interface QoeAnchor {
  dimension: QoeDimensionId;
  label: string;
  /** Scores 100 at or better than this. */
  good: number;
  /** Scores 0 at or worse than this. */
  bad: number;
  unit: AnchorUnit;
  /** What is counted / left out. */
  note?: string;
}

export const QOE_ANCHORS = {
  apsOffline: { dimension: "availability", label: "Access points offline now", good: 0, bad: 0.5, unit: "share", note: "share of all APs" },
  gatewayOutages: { dimension: "availability", label: "Gateway outages, 30 days", good: 0, bad: 4, unit: "count" },
  beaconOutages: {
    dimension: "availability", label: "Beacon outages per Beacon, 30 days", good: 0, bad: 15, unit: "count",
    note: "average over Beacons; a Beacon that went down with the gateway counts once, on the gateway",
  },
  reboots: {
    dimension: "availability", label: "Unrequested reboots, 30 days", good: 0, bad: 5, unit: "count",
    note: "reboots asked for from the console, app or operator don't count, nor do the outages they cause",
  },
  cloudDrops: { dimension: "wan", label: "Cloud disconnections, 30 days", good: 0, bad: 20, unit: "count", note: "gateway lost its Corteca connection, WiFi kept running" },
  backhaulBad: { dimension: "backhaul", label: "Backhaul went bad, 7 days", good: 0, bad: 20, unit: "count", note: "per wireless Beacon" },
  ethernetRate: { dimension: "backhaul", label: "Slowest Ethernet backhaul", good: 1000, bad: 100, unit: "Mbps" },
  weakClients: { dimension: "coverage", label: "WiFi clients below −70 dBm", good: 0, bad: 0.4, unit: "share" },
  slowBand: { dimension: "clients", label: "Clients on a slower band than they support", good: 0, bad: 0.5, unit: "share", note: "client and its AP both support a faster band on that SSID" },
  busyRadio: { dimension: "airtime", label: "Busiest radio", good: 40, bad: 80, unit: "percent", note: "airtime in use, online APs; average where the gateway gives one" },
  otherNetworks: { dimension: "airtime", label: "Airtime taken by other networks", good: 20, bad: 50, unit: "percent", note: "the radio where it is highest" },
  noise: { dimension: "airtime", label: "Highest noise floor", good: -95, bad: -80, unit: "dBm" },
} satisfies Record<string, QoeAnchor>;

/** Corteca's backhaul rating as a score; a dimension's rating metric is the mean over wireless links. */
export const BACKHAUL_RATING: Record<string, number> = { good: 100, fair: 60, poor: 20 };

/** Measurements that aren't a straight line between two anchors. */
export const QOE_RULES: { dimension: QoeDimensionId; label: string; rule: string }[] = [
  { dimension: "wan", label: "Internet connection now", rule: "Connected = 100, anything else = 0 — and then Internet is only this measurement, so the total is at most 15" },
  { dimension: "backhaul", label: "Backhaul rating now", rule: "Corteca's rating per wireless link: good 100 · fair 60 · poor 20, averaged over the links" },
];

/** 100 at or better than `good`, 0 at or worse than `bad`, a straight line between (either direction). */
export function anchor(value: number, good: number, bad: number): number {
  const t = (value - good) / (bad - good);
  return Math.round(100 * Math.min(1, Math.max(0, 1 - t)));
}

export const scoreBy = (a: QoeAnchor, value: number) => anchor(value, a.good, a.bad);

export function formatAnchor(a: QoeAnchor, v: number): string {
  switch (a.unit) {
    case "share": return `${Math.round(v * 100)}%`;
    case "percent": return `${v}%`;
    case "Mbps": return v >= 1000 ? `${v / 1000} Gbps` : `${v} Mbps`;
    case "dBm": return `${v} dBm`;
    default: return String(v);
  }
}
