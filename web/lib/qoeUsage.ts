// Home QoE usage weights: per-AP measurements count by how many clients the AP serves, so a
// failing Beacon nobody uses doesn't sink a home where everything else works. Each AP gets
// USAGE_FLOOR of an equal share plus the rest by its share of clients served — so an unused AP
// still counts a little (it may be unused *because* it is bad). Clients served = online now (MCP)
// or last seen on that AP within USAGE_DAYS (Corteca's client history).

import type { Member } from "@/web/lib/corteca/types";
import type { McpNetwork } from "@/web/lib/mcpNetwork";
import type { EventItem } from "@/web/lib/eventItems";
import { recentlyDisconnected } from "@/web/lib/recentlyDisconnected";

export const USAGE_FLOOR = 0.25;
export const USAGE_DAYS = 7;

const norm = (mac: string) => mac.toUpperCase().replace(/:/g, "-");

export interface ApUsage {
  /** Clients on the AP itself (normalised MAC → count). */
  own: Map<string, number>;
  /** Clients on the AP and every AP behind it (what its backhaul or an outage takes down). */
  subtree: Map<string, number>;
  /** "history" when Corteca's client history was used, "now" when only clients online now. */
  source: "history" | "now";
}

export function apUsage(network: McpNetwork, history: Member[] | null, now: number): ApUsage {
  const clients = new Map<string, Set<string>>();
  const add = (ap: string | undefined, id: string) => {
    if (!ap) return;
    const k = norm(ap);
    (clients.get(k) ?? clients.set(k, new Set()).get(k)!).add(norm(id));
  };
  for (const m of network.members) if (m.connected) add(m.device_id, m.id);
  if (history) {
    const since = now - USAGE_DAYS * 86_400_000;
    for (const m of recentlyDisconnected(history, network, null, now)) {
      if (Date.parse(m.last_seen ?? "") >= since) add(m.device_id, m.id);
    }
  }

  const children = new Map<string, string[]>();
  for (const l of network.backhaul) {
    const p = norm(l.parentMac);
    children.set(p, [...(children.get(p) ?? []), norm(l.childMac)]);
  }
  const subtreeIds = (ap: string, seen = new Set<string>()): Set<string> => {
    if (seen.has(ap)) return new Set();
    seen.add(ap);
    const ids = new Set(clients.get(ap) ?? []);
    for (const c of children.get(ap) ?? []) for (const id of subtreeIds(c, seen)) ids.add(id);
    return ids;
  };

  const own = new Map<string, number>(), subtree = new Map<string, number>();
  for (const ap of network.aps) {
    const k = norm(ap.mac);
    own.set(k, clients.get(k)?.size ?? 0);
    subtree.set(k, subtreeIds(k).size);
  }
  return { own, subtree, source: history ? "history" : "now" };
}

/**
 * Weights for these APs, summing to 1: USAGE_FLOOR of an equal share each, plus the rest by
 * clients served (`by`: "subtree" for what an AP's failure takes down, "own" for its radios).
 * With no clients on any of them, equal weights.
 */
export function usageWeights(macs: string[], usage: ApUsage, by: "own" | "subtree" = "subtree"): Map<string, number> {
  const keys = macs.map(norm);
  const served = keys.map((k) => usage[by].get(k) ?? 0);
  const total = served.reduce((s, n) => s + n, 0);
  const n = keys.length;
  return new Map(keys.map((k, i) => [
    k,
    total ? USAGE_FLOOR / n + (1 - USAGE_FLOOR) * (served[i] / total) : 1 / n,
  ]));
}

/** Σ weight × value over items (weights from usageWeights; items not in it count 0). */
export function weightedSum(items: { mac: string; value: number }[], weights: Map<string, number>): number {
  return items.reduce((s, x) => s + (weights.get(norm(x.mac)) ?? 0) * x.value, 0);
}

export const servedBy = (usage: ApUsage, mac: string) => usage.subtree.get(norm(mac)) ?? 0;

export interface QoeNote {
  text: string;
  target: { kind: "ap"; id: string };
}

/**
 * Beacons nobody used in USAGE_DAYS that still misbehave: their losses are small after weighting,
 * so they get a note of their own ("check its placement"), never hidden.
 */
export function unusedApNotes(network: McpNetwork, events: EventItem[] | null, usage: ApUsage, now: number): QoeNote[] {
  const since = now - USAGE_DAYS * 86_400_000;
  return network.aps.flatMap((ap): QoeNote[] => {
    if (ap.role === "root" || servedBy(usage, ap.mac) > 0) return [];
    const mine = (events ?? []).filter((it) => it.device === ap.mac && it.start >= since);
    const bad = mine.filter((it) => it.kind === "backhaul").reduce((s, it) => s + it.times, 0);
    const offline = mine.filter((it) => it.kind === "outage" && !it.cloudOnly).length;
    const link = network.backhaul.find((l) => l.childMac === ap.mac);
    const poor = link?.quality === "poor";
    if (bad < 10 && offline < 3 && !poor) return [];
    const name = ap.nickname || ap.model || ap.mac;
    const what = [
      bad >= 10 && `its backhaul went bad ${bad}×`,
      offline >= 3 && `it went offline ${offline}×`,
      poor && "its backhaul is poor now",
    ].filter((x): x is string => !!x);
    const list = what.length > 1 ? `${what.slice(0, -1).join(", ")} and ${what[what.length - 1]}` : what[0];
    return [{ text: `${name} had no clients in ${USAGE_DAYS} days, but ${list}. Check its placement, or whether it's needed.`, target: { kind: "ap", id: ap.mac } }];
  });
}
