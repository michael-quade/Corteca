// Home QoE metrics: what each of the six dimensions measures, and its good / bad anchors.
// See qoeScore.ts for how they combine. Pure functions over data the MCP visualizer already has.

import type { McpAccessPoint, McpNetwork } from "@/web/lib/mcpNetwork";
import type { EventItem } from "@/web/lib/eventItems";
import type { MeasuredDimension, QoeDimensionId, QoeInput, QoeMetric } from "@/web/lib/qoeScore";
import { clientName, clientSignalDbm, isWired } from "@/web/lib/clientFields";
import { bandUpgrade } from "@/web/lib/clientInsights";
import { WEAK_SIGNAL_DBM } from "@/web/lib/topologySelection";
import { airtime } from "@/web/lib/qoeAirtime";
import { servedBy, usageWeights, weightedSum, type ApUsage } from "@/web/lib/qoeUsage";
import { BACKHAUL_RATING as RATING, QOE_ANCHORS as A, scoreBy } from "@/web/lib/qoeAnchors";
import { inUpgrade, notCounted, upgradesOf, type Upgrades } from "@/web/lib/qoeUpgrades";

const DAY = 86_400_000;
const MINUTE = 60_000;

const pct = (n: number) => `${Math.round(n * 100)}%`;
const times = (n: number) => `${n}×`;
const apName = (ap: McpAccessPoint) => ap.nickname || (ap.role === "root" ? "Gateway" : ap.model || ap.mac);
const norm = (mac: string) => mac.toUpperCase().replace(/:/g, "-");
/** " (no clients in 7 days)" when nobody used the AP, so a loss on it reads as such. */
const servedNote = (usage: ApUsage, mac: string) => (servedBy(usage, mac) ? "" : " (no clients in 7 days)");

export function measureDimensions(input: QoeInput, usage: ApUsage): Record<QoeDimensionId, MeasuredDimension> {
  const { network, now } = input;
  const events = input.events?.filter((it) => (it.end ?? it.start) >= now - 30 * DAY) ?? null;
  const eventsMissing = input.eventsState === "loading" ? "events (loading)" : "events (not available)";
  const fw = upgradesOf(input.events ?? [], network);
  return {
    availability7: availability(network, events, now, 7, eventsMissing, usage, fw),
    availability30: availability(network, events, now, 30, eventsMissing, usage, fw),
    wan: wan(network),
    cloud7: cloud(network, events, now, 7, eventsMissing),
    cloud30: cloud(network, events, now, 30, eventsMissing),
    backhaul7: backhaul(network, events, now, 7, eventsMissing, usage, fw),
    backhaul30: backhaul(network, events, now, 30, eventsMissing, usage, fw),
    coverage: coverage(network),
    clients: clients(network),
    airtime: airtime(network, input.airtime, usage),
  };
}

// ── Availability: outages and reboots over 7 and 30 days, APs offline now ───────

// Reboots asked for (console / app / operator) don't count, nor an outage that is only such a reboot,
// nor anything during a firmware upgrade (qoeUpgrades.ts). TODO: factory resets still count — undecided.
const REQUESTED_REBOOT = /^remote/i;
const isRequestedReboot = (e: EventItem["events"][number]) =>
  e.operation === "DEV_REBOOT" && (e.originType === "USER" || REQUESTED_REBOOT.test(e.data.reason ?? ""));
const isPlanned = (it: EventItem) => {
  const reboots = it.events.filter((e) => e.operation === "DEV_REBOOT");
  return reboots.length > 0 && reboots.every(isRequestedReboot);
};
const isOutage = (it: EventItem) => it.kind === "outage" && !it.cloudOnly && !isPlanned(it);

type Window = 7 | 30;
const AV = {
  7: { gateway: A.gatewayOutages7, beacon: A.beaconOutages7, reboots: A.reboots7 },
  30: { gateway: A.gatewayOutages30, beacon: A.beaconOutages30, reboots: A.reboots30 },
} as const;

/** Availability over the last `days`: outages and reboots in that window (7 days also: APs offline now). */
function availability(network: McpNetwork, events: EventItem[] | null, now: number, days: Window, eventsMissing: string, usage: ApUsage, fw: Upgrades): MeasuredDimension {
  const metrics: QoeMetric[] = [];
  const root = network.aps.find((a) => a.role === "root");
  const a = AV[days];
  const inWindow = `in ${days} days`;

  // Offline APs by usage weight: a gateway down takes everyone, an unused Beacon little.
  const offline = network.aps.filter((x) => !x.online);
  if (days === 7 && network.aps.length) {
    const share = weightedSum(offline.map((x) => ({ mac: x.mac, value: 1 })), usageWeights(network.aps.map((x) => x.mac), usage));
    metrics.push({
      label: A.apsOffline.label,
      value: `${offline.length} of ${network.aps.length}${offline.length ? ` (${Math.round(share * 100)}% by use)` : ""}`,
      score: scoreBy(A.apsOffline, share),
      reason: offline.length ? `${offline.map(apName).join(", ")} offline now` : undefined,
      target: offline[0] ? { kind: "ap", id: offline[0].mac } : null,
    });
  }
  if (!events) return { metrics, missing: [eventsMissing] };

  const inWin = events.filter((it) => isOutage(it) && (it.end ?? it.start) >= now - days * DAY);
  const outages = inWin.filter((it) => !inUpgrade(fw, it.device, it.start));
  const upgradeOutages = inWin.filter((it) => !outages.includes(it));
  const gwOutages = root ? outages.filter((it) => it.device === root.mac) : [];
  if (root) {
    const gwUpgrades = upgradeOutages.filter((it) => it.device === root.mac).length;
    metrics.push({
      label: a.gateway.label,
      value: `${gwOutages.length}${gwUpgrades ? ` (${notCounted(gwUpgrades, "outage")})` : ""}`,
      score: scoreBy(a.gateway, gwOutages.length),
      reason: gwOutages.length ? `Gateway offline ${times(gwOutages.length)} ${inWindow}` : undefined,
      target: { kind: "ap", id: root.mac },
    });
  }

  // A Beacon that went down with the gateway is already counted there.
  const withGateway = (it: EventItem) => gwOutages.some((g) =>
    Math.abs(g.start - it.start) <= 3 * MINUTE || (it.start >= g.start && (g.end == null || it.start <= g.end)));
  const beacons = network.aps.filter((x) => x.role !== "root");
  if (beacons.length) {
    // Mean per Beacon, weighted by the clients each one serves (USAGE_FLOOR keeps unused ones in).
    const w = usageWeights(beacons.map((x) => x.mac), usage);
    const per = beacons.map((ap) => ({ ap, n: outages.filter((it) => it.device === ap.mac && !withGateway(it)).length }));
    const mean = weightedSum(per.map((x) => ({ mac: x.ap.mac, value: x.n })), w);
    const worst = per.reduce((x, y) => (y.n * (w.get(norm(y.ap.mac)) ?? 0) > x.n * (w.get(norm(x.ap.mac)) ?? 0) ? y : x));
    metrics.push({
      label: a.beacon.label,
      value: `${mean.toFixed(1)} weighted (${per.reduce((s, x) => s + x.n, 0)} in all)`,
      score: scoreBy(a.beacon, mean),
      reason: worst.n ? `${apName(worst.ap)} offline ${times(worst.n)} ${inWindow}${servedNote(usage, worst.ap.mac)}` : undefined,
      target: { kind: "ap", id: worst.ap.mac },
    });
  }

  // Gateway reboots count once each; a Beacon's by its usage weight among the Beacons (× their
  // number, so equal use counts each reboot once).
  const reboots = outages.flatMap((it) => it.events)
    .filter((e) => e.operation === "DEV_REBOOT" && !isRequestedReboot(e) && !inUpgrade(fw, e.device, e.at));
  const upgradeReboots = inWin.flatMap((it) => it.events)
    .filter((e) => e.operation === "DEV_REBOOT" && !isRequestedReboot(e) && !reboots.includes(e)).length;
  const upgradeNote = upgradeReboots ? `; ${notCounted(upgradeReboots, "reboot")}` : "";
  const bw = usageWeights(beacons.map((x) => x.mac), usage);
  const counted = reboots.reduce((s, e) => s + (root && e.device && norm(e.device) === norm(root.mac)
    ? 1 : (bw.get(norm(e.device ?? "")) ?? 1 / Math.max(1, beacons.length)) * beacons.length), 0);
  metrics.push({
    label: a.reboots.label,
    value: `${reboots.length ? `${reboots.length} (${counted.toFixed(1)} weighted)` : "0"}${upgradeNote}`,
    score: scoreBy(a.reboots, counted),
    reason: reboots.length
      ? `${reboots.length} reboot${reboots.length === 1 ? "" : "s"} not requested remotely ${inWindow} (power cycles, button, crashes)${upgradeNote}`
      : undefined,
    target: reboots[0]?.device ? { kind: "ap", id: reboots[0].device } : null,
  });
  return { metrics, missing: [] };
}

// ── Internet: WAN up now ────────────────────────────────────────────────────
// (Cloud disconnections are their own dimension: losing Corteca doesn't mean the internet was down.)

function wan(network: McpNetwork): MeasuredDimension {
  const metrics: QoeMetric[] = [];
  const missing = ["speed test"];
  const root = network.aps.find((a) => a.role === "root");
  const w = network.wan;
  if (w === undefined) missing.push("WAN status (loading)");
  else if (w === "error") missing.push("WAN status (gateway didn't answer)");
  else {
    const up = /^connected$/i.test(w.connection ?? "") || (!w.connection && /^up$/i.test(w.status));
    metrics.push({
      label: "Internet connection now",
      value: w.connection || w.status || "unknown",
      score: up ? 100 : 0,
      reason: up ? undefined : `Internet connection ${w.connection || w.status || "down"}`,
      target: root ? { kind: "wan", id: root.mac } : null,
    });
  }
  return { metrics, missing };
}

// ── Cloud connection: gateway ↔ Corteca (management, not the subscriber's internet) ──

function cloud(network: McpNetwork, events: EventItem[] | null, now: number, days: Window, eventsMissing: string): MeasuredDimension {
  const root = network.aps.find((a) => a.role === "root");
  if (!events) return { metrics: [], missing: [eventsMissing] };
  if (!root) return { metrics: [], missing: [] };
  const a = days === 7 ? A.cloudDrops7 : A.cloudDrops30;
  const drops = events.filter((it) => it.kind === "outage" && it.cloudOnly && it.device === root.mac
    && (it.end ?? it.start) >= now - days * DAY).length;
  return {
    missing: [],
    metrics: [{
      label: a.label,
      value: String(drops),
      score: scoreBy(a, drops),
      reason: drops ? `Gateway lost its Corteca connection ${times(drops)} in ${days} days` : undefined,
      target: { kind: "wan", id: root.mac },
    }],
  };
}

// ── Backhaul: 7 days = Corteca's rating now, bad episodes, slow Ethernet; 30 days = bad episodes ──

function backhaul(network: McpNetwork, events: EventItem[] | null, now: number, days: Window, eventsMissing: string, usage: ApUsage, fw: Upgrades): MeasuredDimension {
  const links = network.backhaul.filter((l) => l.medium);
  if (!links.length) return { metrics: [], missing: [], notApplicable: network.aps.length > 1 ? "No backhaul reported" : "Single access point" };
  const metrics: QoeMetric[] = [];
  const missing: string[] = [];
  const ap = (mac: string) => network.aps.find((a) => a.mac === mac);
  const linkName = (child: string) => {
    const l = links.find((x) => x.childMac === child);
    const p = l && ap(l.parentMac);
    const c = ap(child);
    return `${p ? apName(p) : "?"} → ${c ? apName(c) : child} backhaul`;
  };

  const wireless = links.filter((l) => l.medium !== "ethernet");
  // Each link counts by the clients behind it (its child AP and anything beyond).
  const linkWeights = (ls: typeof links) => usageWeights(ls.map((l) => l.childMac), usage);
  const rated = wireless.filter((l) => l.quality && RATING[l.quality] != null);
  if (days === 7 && rated.length) {
    const worst = rated.reduce((a, b) => (RATING[b.quality as string] < RATING[a.quality as string] ? b : a));
    const weakest = (worst.mloBands?.length ? worst.mloBands : [worst])
      .filter((b) => b.rssiDbm != null)
      .sort((a, b) => (a.rssiDbm as number) - (b.rssiDbm as number))[0];
    const signal = weakest ? ` (${weakest.rssiDbm} dBm${worst.mloBands?.length && weakest.band ? ` on ${weakest.band}` : ""})` : "";
    metrics.push({
      label: "Backhaul rating now",
      value: rated.map((l) => l.quality).join(" · "),
      score: Math.round(weightedSum(rated.map((l) => ({ mac: l.childMac, value: RATING[l.quality as string] })), linkWeights(rated))),
      reason: worst.quality !== "good" ? `${linkName(worst.childMac)} ${worst.quality} now${signal}${servedNote(usage, worst.childMac)}` : undefined,
      target: { kind: "link", id: worst.childMac },
    });
  }

  if (wireless.length) {
    if (!events) missing.push(eventsMissing);
    else {
      const all = events.filter((it) => it.kind === "backhaul" && it.start >= now - days * DAY);
      const recent = all.filter((it) => !inUpgrade(fw, it.device, it.start));
      const skipped = all.length - recent.length;
      const a = days === 7 ? A.backhaulBad7 : A.backhaulBad30;
      const byAp = new Map<string, number>();
      for (const it of recent) if (it.device) byAp.set(it.device, (byAp.get(it.device) ?? 0) + it.times);
      const total = [...byAp.values()].reduce((s, n) => s + n, 0);
      const w = linkWeights(wireless);
      const perBeacon = weightedSum(wireless.map((l) => ({ mac: l.childMac, value: byAp.get(l.childMac) ?? 0 })), w);
      const [worstMac, worstN] = [...byAp.entries()].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
      const worstAp = worstMac ? ap(worstMac) : undefined;
      metrics.push({
        label: a.label,
        value: `${perBeacon.toFixed(1)} weighted (${total} in all${skipped ? `; ${notCounted(skipped, "episode")}` : ""})`,
        score: scoreBy(a, perBeacon),
        reason: total
          ? `Backhaul went bad ${times(total)} in ${days} days${worstAp ? `, ${worstN} on ${apName(worstAp)}${servedNote(usage, worstAp.mac)}` : ""}`
          : undefined,
        target: worstMac ? { kind: "ap", id: worstMac } : null,
      });
    }
  }

  const wired = links.filter((l) => l.medium === "ethernet" && l.rateMbps != null);
  if (days === 7 && wired.length) {
    const slowest = wired.reduce((a, b) => ((b.rateMbps as number) < (a.rateMbps as number) ? b : a));
    const rate = slowest.rateMbps as number;
    const score = weightedSum(wired.map((l) => ({ mac: l.childMac, value: scoreBy(A.ethernetRate, l.rateMbps as number) })), linkWeights(wired));
    metrics.push({
      label: A.ethernetRate.label,
      value: `${rate} Mbps${wired.length > 1 ? " (slowest; links weighted by use)" : ""}`,
      score: Math.round(score),
      reason: rate < 1000 ? `${linkName(slowest.childMac)} at ${rate} Mbps (below 1 Gbps)` : undefined,
      target: { kind: "link", id: slowest.childMac },
    });
  }
  return { metrics, missing };
}

// ── Coverage and client experience (MCP members, online now) ───────────────────

const wifiClients = (network: McpNetwork) => network.members.filter((m) => m.connected && !isWired(m));

function coverage(network: McpNetwork): MeasuredDimension {
  const withSignal = wifiClients(network)
    .map((m) => ({ m, dbm: clientSignalDbm(m) }))
    .filter((x): x is { m: typeof x.m; dbm: number } => x.dbm != null);
  if (!withSignal.length) return { metrics: [], missing: [], notApplicable: "No WiFi clients online" };
  const weak = withSignal.filter((x) => x.dbm < WEAK_SIGNAL_DBM).sort((a, b) => a.dbm - b.dbm);
  const share = weak.length / withSignal.length;
  return {
    missing: [],
    metrics: [{
      label: A.weakClients.label,
      value: `${weak.length} of ${withSignal.length} (${pct(share)})`,
      score: scoreBy(A.weakClients, share),
      reason: weak.length
        ? `${weak.length} of ${withSignal.length} WiFi clients on weak signal (${clientName(weak[0].m)} at ${weak[0].dbm} dBm)`
        : undefined,
      target: weak[0] ? { kind: "client", id: weak[0].m.id } : null,
    }],
  };
}

function clients(network: McpNetwork): MeasuredDimension {
  const wifi = wifiClients(network);
  if (!wifi.length) return { metrics: [], missing: [], notApplicable: "No WiFi clients online" };
  const slow = wifi.filter((m) => bandUpgrade(m, network));
  const share = slow.length / wifi.length;
  return {
    missing: ["client disconnects"],
    metrics: [{
      label: A.slowBand.label,
      value: `${slow.length} of ${wifi.length} (${pct(share)})`,
      score: scoreBy(A.slowBand, share),
      reason: slow.length ? `${slow.length} client${slow.length === 1 ? "" : "s"} could use a faster band (${clientName(slow[0])})` : undefined,
      target: slow[0] ? { kind: "client", id: slow[0].id } : null,
    }],
  };
}
