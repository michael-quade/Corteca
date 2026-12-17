// Operator check-up: today's equipment figures against the sealed install. Rule thresholds come
// from the prototype's checkup.go. Rooms can't be re-measured from the cloud (nobody stands in
// them), so phase 1 compares what the gateway reports by itself: APs online, backhaul, fiber line.

import type { BirthRecord, DeviceRec, LineRec } from "./types";

export interface TodayDevice {
  id: string;
  model: string;
  online: boolean;
  backhaul?: DeviceRec["backhaul"];
}

export interface CheckItem {
  deviceId: string;
  label: string;
  room: string;
  install: string;
  today: string;
  worse: boolean;
}

export interface CheckupResult {
  at: string;
  revision: number;
  devices: CheckItem[];
  line?: { installDbm: number; todayDbm: number | null; changed: boolean };
  /** Devices found today that weren't installed (e.g. a Beacon added later). */
  added: string[];
  flags: string[];
}

/** A drop the prototype calls worse: ≥ 30 % and either below target or below half the install value. */
export function isWorse(install: number, today: number, target?: number): boolean {
  if (!(install > 0)) return false;
  return today < install * 0.7 && ((target !== undefined && today < target) || today < install * 0.5);
}

const rate = (m?: number) => (m === undefined ? "—" : m >= 1000 ? `${(m / 1000).toFixed(m % 1000 ? 1 : 0)} Gbps` : `${Math.round(m)} Mbps`);
function backhaulText(b?: DeviceRec["backhaul"]): string {
  if (!b || b.type === "None") return "—";
  const parts: string[] = [b.type];
  if (b.signalDbm !== undefined && b.type === "Wi-Fi") parts.push(`${b.signalDbm} dBm`);
  if (b.linkMbps !== undefined) parts.push(rate(b.linkMbps));
  return parts.join(" · ");
}

export function compareCheckup(rec: BirthRecord, today: TodayDevice[], todayLine: LineRec | null | undefined): CheckupResult {
  const now = new Map(today.map((d) => [d.id, d]));
  const out: CheckupResult = { at: new Date().toISOString(), revision: rec.revision, devices: [], added: [], flags: [] };
  for (const d of rec.devices.filter((x) => x.kind === "gateway" || x.kind === "beacon")) {
    const t = now.get(d.id);
    const where = d.room ? ` (${d.room})` : "";
    const item: CheckItem = { deviceId: d.id, label: d.label, room: d.room, install: backhaulText(d.backhaul), today: "—", worse: false };
    if (!t || !t.online) {
      item.today = t ? "Offline" : "Not in the mesh";
      item.worse = true;
      out.flags.push(`${d.label}${where} is ${t ? "offline" : "no longer in the mesh"}. Check it is plugged in and switched on.`);
    } else {
      item.today = d.kind === "gateway" ? "Online" : backhaulText(t.backhaul);
      const was = d.backhaul, is = t.backhaul;
      if (d.kind === "beacon" && was && is) {
        if (was.type !== is.type && was.type !== "None") {
          item.worse = is.type === "Wi-Fi" && was.type === "Ethernet";
          out.flags.push(`${d.label}${where} was ${was.type === "Wi-Fi" ? "wireless" : "wired"} at install and is ${is.type === "Wi-Fi" ? "wireless" : "wired"} now.`);
        } else if (was.linkMbps && is.linkMbps !== undefined && isWorse(was.linkMbps, is.linkMbps)) {
          item.worse = true;
          out.flags.push(`${d.label}${where}'s backhaul is slower than at install (${rate(was.linkMbps)} → ${rate(is.linkMbps)}). Was it moved or put behind something?`);
        }
      }
    }
    out.devices.push(item);
  }
  const installed = new Set(rec.devices.map((d) => d.id));
  out.added = today.filter((d) => !installed.has(d.id)).map((d) => d.model || d.id);
  if (rec.line) {
    const todayDbm = todayLine?.rxPowerDbm ?? null;
    const changed = todayDbm !== null && Math.abs(todayDbm - rec.line.rxPowerDbm) > 2;
    out.line = { installDbm: rec.line.rxPowerDbm, todayDbm, changed };
    if (changed) out.flags.push(`The fiber line level has changed since install (${rec.line.rxPowerDbm.toFixed(1)} → ${todayDbm!.toFixed(1)} dBm). Check the line.`);
  }
  return out;
}
