// Firmware upgrades for the Home QoE score: the reboot an upgrade needs is planned, not a fault.
//
// Corteca logs an upgrade as DEV_FIRMWARE_UPGRADED "STATUS: initiated" (ORIGIN AGENT), then the
// device reboots — logged as DEV_REBOOT reason **LocalReboot**, origin DEVICE, the same as a button
// press — goes off, and on boot DEV_FIRMWARE_UPGRADED with old_firmware / new_firmware
// (C0-2E-1D-5E-5D-20 on 2026-11-12: the Beacon 9 in 8 min, the gateway in two stages of ~6 min).
// So an outage, reboot or backhaul-bad episode that starts while an upgrade is running on that
// device — or on the gateway, which takes the whole mesh down with it — doesn't count.

import type { EventItem } from "@/web/lib/eventItems";
import type { NetworkEvent } from "@/web/lib/networkEvents";
import type { McpNetwork } from "@/web/lib/mcpNetwork";
import { isFailure } from "@/web/lib/eventPriority";

/** Longest an upgrade may run before its reboot stops counting as part of it. */
export const UPGRADE_WINDOW_MS = 20 * 60_000;
/** Slack after the "upgraded" event: the outage's last events (switch on, reconnect) land with it. */
const AFTER_MS = 2 * 60_000;

export interface UpgradeWindow { device: string; start: number; end: number }

const norm = (mac: string) => mac.toUpperCase().replace(/:/g, "-");
const isStarted = (e: NetworkEvent) => /initiat|start|progress/i.test(e.data.STATUS ?? e.data.status ?? "");
const isDone = (e: NetworkEvent) => !isFailure(e) && !isStarted(e) && !!(e.data.new_firmware || e.data.old_firmware);

/** One window per upgrade: from "initiated" to "upgraded" (or a failure, or 20 min); a lone "upgraded" covers the 20 min before it. */
export function upgradeWindows(items: EventItem[]): UpgradeWindow[] {
  const fw = items.flatMap((it) => it.events)
    .filter((e) => e.operation === "DEV_FIRMWARE_UPGRADED" && e.device)
    .sort((a, b) => a.at - b.at);
  const seen = new Set<string>();
  const windows: UpgradeWindow[] = [];
  const open = new Map<string, UpgradeWindow>();
  for (const e of fw) {
    if (seen.has(e.id)) continue;
    seen.add(e.id);
    const dev = norm(e.device as string);
    const w = open.get(dev);
    if (w && e.at - w.start > UPGRADE_WINDOW_MS) open.delete(dev);
    const cur = open.get(dev);
    if (isFailure(e)) {
      // A failed upgrade is a fault: its window ends here, later reboots count.
      if (cur) { cur.end = e.at; open.delete(dev); }
    } else if (isStarted(e)) {
      if (!cur) { const nw = { device: dev, start: e.at, end: e.at + UPGRADE_WINDOW_MS }; open.set(dev, nw); windows.push(nw); }
    } else if (isDone(e)) {
      if (cur) { cur.end = e.at + AFTER_MS; open.delete(dev); }
      else windows.push({ device: dev, start: e.at - UPGRADE_WINDOW_MS, end: e.at + AFTER_MS });
    }
  }
  return windows;
}

/** A network's upgrade windows and its gateway MAC (a gateway upgrade takes the whole mesh down). */
export interface Upgrades { windows: UpgradeWindow[]; root: string | null }

export const upgradesOf = (items: EventItem[], network: McpNetwork): Upgrades =>
  ({ windows: upgradeWindows(items), root: network.aps.find((a) => a.role === "root")?.mac ?? null });

/** True when `at` falls in an upgrade of `device` or of the gateway. */
export function inUpgrade(fw: Upgrades, device: string | null, at: number): boolean {
  if (!fw.windows.length) return false;
  const devs = [device, fw.root].filter((d): d is string => !!d).map(norm);
  return fw.windows.some((w) => devs.includes(w.device) && at >= w.start && at <= w.end);
}

/** "2 reboots during firmware upgrades not counted" — for a metric's value. */
export const notCounted = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : "s"} during firmware upgrades not counted`;
