// Home QoE metrics: what each of the six dimensions measures, and its good / bad anchors.
// See qoeScore.ts for how they combine. Pure functions over data the MCP visualizer already has.

import type { McpAccessPoint, McpNetwork } from "@/web/lib/mcpNetwork";
import type { EventItem } from "@/web/lib/eventItems";
import type { MeasuredDimension, QoeDimensionId, QoeInput, QoeMetric } from "@/web/lib/qoeScore";
import { clientName, clientSignalDbm, isWired } from "@/web/lib/clientFields";
import { bandUpgrade } from "@/web/lib/clientInsights";
import { WEAK_SIGNAL_DBM } from "@/web/lib/topologySelection";
import { BACKHAUL_RATING as RATING, QOE_ANCHORS as A, scoreBy } from "@/web/lib/qoeAnchors";

const DAY = 86_400_000;
const MINUTE = 60_000;

const pct = (n: number) => `${Math.round(n * 100)}%`;
const times = (n: number) => `${n}×`;
const apName = (ap: McpAccessPoint) => ap.nickname || (ap.role === "root" ? "Gateway" : ap.model || ap.mac);

export function measureDimensions(input: QoeInput): Record<QoeDimensionId, MeasuredDimension> {
  const { network, now } = input;
  const events = input.events?.filter((it) => (it.end ?? it.start) >= now - 30 * DAY) ?? null;
  const eventsMissing = input.eventsState === "loading" ? "events (loading)" : "events (not available)";
  return {
    availability7: availability(network, events, now, 7, eventsMissing),
    availability30: availability(network, events, now, 30, eventsMissing),
    wan: wan(network),
    cloud: cloud(network, events, eventsMissing),
    backhaul: backhaul(network, events, now, eventsMissing),
    coverage: coverage(network),
    clients: clients(network),
    airtime: airtime(network),
  };
}

// ── Availability: outages and reboots over 7 and 30 days, APs offline now ───────

// Reboots someone asked for (Corteca console / app / operator) don't count against the home,
// and neither does an outage that is only such a reboot.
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
function availability(network: McpNetwork, events: EventItem[] | null, now: number, days: Window, eventsMissing: string): MeasuredDimension {
  const metrics: QoeMetric[] = [];
  const root = network.aps.find((a) => a.role === "root");
  const a = AV[days];
  const inWindow = `in ${days} days`;

  const offline = network.aps.filter((x) => !x.online);
  if (days === 7 && network.aps.length) {
    metrics.push({
      label: A.apsOffline.label,
      value: `${offline.length} of ${network.aps.length}`,
      score: scoreBy(A.apsOffline, offline.length / network.aps.length),
      reason: offline.length ? `${offline.map(apName).join(", ")} offline now` : undefined,
      target: offline[0] ? { kind: "ap", id: offline[0].mac } : null,
    });
  }
  if (!events) return { metrics, missing: [eventsMissing] };

  const outages = events.filter((it) => isOutage(it) && (it.end ?? it.start) >= now - days * DAY);
  const gwOutages = root ? outages.filter((it) => it.device === root.mac) : [];
  if (root) {
    metrics.push({
      label: a.gateway.label,
      value: String(gwOutages.length),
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
    const per = beacons.map((ap) => ({ ap, n: outages.filter((it) => it.device === ap.mac && !withGateway(it)).length }));
    const mean = per.reduce((s, x) => s + x.n, 0) / beacons.length;
    const worst = per.reduce((x, y) => (y.n > x.n ? y : x));
    metrics.push({
      label: a.beacon.label,
      value: `${mean.toFixed(1)} (${per.reduce((s, x) => s + x.n, 0)} in all)`,
      score: scoreBy(a.beacon, mean),
      reason: worst.n ? `${apName(worst.ap)} offline ${times(worst.n)} ${inWindow}` : undefined,
      target: { kind: "ap", id: worst.ap.mac },
    });
  }

  const reboots = outages.flatMap((it) => it.events)
    .filter((e) => e.operation === "DEV_REBOOT" && !isRequestedReboot(e));
  metrics.push({
    label: a.reboots.label,
    value: String(reboots.length),
    score: scoreBy(a.reboots, reboots.length),
    reason: reboots.length
      ? `${reboots.length} reboot${reboots.length === 1 ? "" : "s"} not requested remotely ${inWindow} (power cycles, button, crashes)`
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

// ── Cloud connection: gateway ↔ Corteca, 30 days (management, not the subscriber's internet) ──

function cloud(network: McpNetwork, events: EventItem[] | null, eventsMissing: string): MeasuredDimension {
  const root = network.aps.find((a) => a.role === "root");
  if (!events) return { metrics: [], missing: [eventsMissing] };
  if (!root) return { metrics: [], missing: [] };
  const drops = events.filter((it) => it.kind === "outage" && it.cloudOnly && it.device === root.mac).length;
  return {
    missing: [],
    metrics: [{
      label: A.cloudDrops.label,
      value: String(drops),
      score: scoreBy(A.cloudDrops, drops),
      reason: drops ? `Gateway lost its Corteca connection ${times(drops)} in 30 days` : undefined,
      target: { kind: "wan", id: root.mac },
    }],
  };
}

// ── Backhaul: Corteca's rating now, bad episodes over 7 days, slow Ethernet ─────

function backhaul(network: McpNetwork, events: EventItem[] | null, now: number, eventsMissing: string): MeasuredDimension {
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
  const rated = wireless.filter((l) => l.quality && RATING[l.quality] != null);
  if (rated.length) {
    const worst = rated.reduce((a, b) => (RATING[b.quality as string] < RATING[a.quality as string] ? b : a));
    const weakest = (worst.mloBands?.length ? worst.mloBands : [worst])
      .filter((b) => b.rssiDbm != null)
      .sort((a, b) => (a.rssiDbm as number) - (b.rssiDbm as number))[0];
    const signal = weakest ? ` (${weakest.rssiDbm} dBm${worst.mloBands?.length && weakest.band ? ` on ${weakest.band}` : ""})` : "";
    metrics.push({
      label: "Backhaul rating now",
      value: rated.map((l) => l.quality).join(" · "),
      score: Math.round(rated.reduce((s, l) => s + RATING[l.quality as string], 0) / rated.length),
      reason: worst.quality !== "good" ? `${linkName(worst.childMac)} ${worst.quality} now${signal}` : undefined,
      target: { kind: "link", id: worst.childMac },
    });
  }

  if (wireless.length) {
    if (!events) missing.push(eventsMissing);
    else {
      const recent = events.filter((it) => it.kind === "backhaul" && it.start >= now - 7 * DAY);
      const byAp = new Map<string, number>();
      for (const it of recent) if (it.device) byAp.set(it.device, (byAp.get(it.device) ?? 0) + it.times);
      const total = [...byAp.values()].reduce((s, n) => s + n, 0);
      const perBeacon = total / wireless.length;
      const [worstMac, worstN] = [...byAp.entries()].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
      const worstAp = worstMac ? ap(worstMac) : undefined;
      metrics.push({
        label: A.backhaulBad.label,
        value: perBeacon.toFixed(1),
        score: scoreBy(A.backhaulBad, perBeacon),
        reason: total ? `Backhaul went bad ${times(total)} in 7 days${worstAp ? `, ${worstN} on ${apName(worstAp)}` : ""}` : undefined,
        target: worstMac ? { kind: "ap", id: worstMac } : null,
      });
    }
  }

  const wired = links.filter((l) => l.medium === "ethernet" && l.rateMbps != null);
  if (wired.length) {
    const slowest = wired.reduce((a, b) => ((b.rateMbps as number) < (a.rateMbps as number) ? b : a));
    const rate = slowest.rateMbps as number;
    metrics.push({
      label: A.ethernetRate.label,
      value: `${rate} Mbps`,
      score: scoreBy(A.ethernetRate, rate),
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

// ── Airtime: busiest radio, other networks, noise (gateway Data Elements) ───────
// Scored from the gateway's EWMA averages where it reports them: the instant values jump between
// reads (noise −91 ↔ −69 dBm 15 s apart on A8-FB-40-AE-F5-C3), and one spike could cap the total.

function airtime(network: McpNetwork): MeasuredDimension {
  const radios = network.aps.filter((a) => a.online).flatMap((ap) => (ap.radios ?? []).map((r) => ({ ap, r })));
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
