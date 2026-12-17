import { compareCheckup, isWorse, type CheckupResult, type TodayDevice } from "./checkup";
import { roomAt } from "./plan";
import { summarise } from "./summary";
import type { BirthRecord, CheckupRecord, LineRec } from "./types";

// A finished check-up: device placement and coverage today against the sealed install, plus the
// equipment checks (APs online, backhaul, fiber line) from checkup.ts. Client + server safe.

export interface RoomCompare {
  floorId: string;
  floor: string;
  room: string;
  /** Weakest point's link rate (Mbps); null = not tested then / now. */
  installMbps: number | null;
  todayMbps: number | null;
  todayPass: boolean | null;
  worse: boolean;
}

export interface PinMove {
  deviceId: string;
  label: string;
  floor: string;
  fromRoom: string;
  toRoom: string;
  metres: number;
}

export interface WalkCheckupResult extends CheckupResult {
  targetMbps: number;
  rooms: RoomCompare[];
  moved: PinMove[];
  /** Devices nobody confirmed in the placement step. */
  unchecked: string[];
  roomsTested: number;
  roomsPass: number;
}

/** Pins further apart than this count as moved (the plan snaps to 0.5 m). */
export const MOVED_METRES = 0.75;

const fmt = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} Gbps` : `${Math.round(m)} Mbps`);

export function comparePlacement(install: BirthRecord, ck: CheckupRecord): PinMove[] {
  const label = (id: string) => install.devices.find((d) => d.id === id)?.label ?? id;
  const out: PinMove[] = [];
  for (const f of install.floors) {
    const now = ck.floors.find((q) => q.id === f.id);
    for (const pin of f.pins) {
      const p = now?.pins.find((q) => q.deviceId === pin.deviceId);
      if (!p || !now) continue;
      const metres = Math.hypot(p.x - pin.x, p.y - pin.y);
      if (metres < MOVED_METRES) continue;
      out.push({
        deviceId: pin.deviceId, label: label(pin.deviceId), floor: f.name, metres: Math.round(metres * 10) / 10,
        fromRoom: roomAt(f, pin.x, pin.y)?.name ?? "outside the rooms", toRoom: roomAt(now, p.x, p.y)?.name ?? "outside the rooms",
      });
    }
  }
  return out;
}

/** `today` null = the gateway couldn't be read: equipment isn't compared. */
export function compareWalk(install: BirthRecord, ck: CheckupRecord, today: TodayDevice[] | null, todayLine: LineRec | null | undefined): WalkCheckupResult {
  const base: CheckupResult = today ? compareCheckup(install, today, todayLine)
    : { at: new Date().toISOString(), revision: install.revision, devices: [], added: [], flags: [] };
  const then = summarise(install);
  const now = summarise({ ...ck, photos: [], devices: [] });
  const key = (floorId: string, room: string) => `${floorId}\n${room}`;
  const nowBy = new Map(now.rooms.map((r) => [key(r.floorId, r.room), r]));
  const rooms: RoomCompare[] = then.rooms.map((r) => {
    const t = nowBy.get(key(r.floorId, r.room));
    const installMbps = r.tested ? r.linkMbps : null;
    const todayMbps = t?.tested ? t.linkMbps : null;
    return {
      floorId: r.floorId, floor: r.floor, room: r.room, installMbps, todayMbps,
      todayPass: todayMbps === null ? null : todayMbps >= ck.targetMbps,
      worse: installMbps !== null && todayMbps !== null && isWorse(installMbps, todayMbps, ck.targetMbps),
    };
  });
  const moved = comparePlacement(install, ck);
  const pinned = install.floors.flatMap((f) => f.pins.map((p) => p.deviceId));
  const unchecked = pinned.filter((id) => !ck.placement[id]).map((id) => install.devices.find((d) => d.id === id)?.label ?? id);

  const flags: string[] = [];
  for (const m of moved) {
    flags.push(m.fromRoom === m.toRoom
      ? `${m.label} has moved ${m.metres} m within ${m.fromRoom} (${m.floor}).`
      : `${m.label} has moved: ${m.fromRoom} → ${m.toRoom} (${m.floor}).`);
  }
  for (const r of rooms.filter((q) => q.worse)) {
    flags.push(`${r.room} (${r.floor}) is slower than at install: ${fmt(r.installMbps!)} → ${fmt(r.todayMbps!)} link rate.`);
  }
  for (const r of rooms.filter((q) => !q.worse && q.todayPass === false && q.installMbps !== null && q.installMbps >= ck.targetMbps)) {
    flags.push(`${r.room} (${r.floor}) now misses the ${fmt(ck.targetMbps)} target (${fmt(r.todayMbps!)}).`);
  }
  if (unchecked.length) flags.push(`Placement not checked for ${unchecked.join(", ")}.`);
  return {
    ...base, flags: [...flags, ...base.flags], targetMbps: ck.targetMbps, rooms, moved, unchecked,
    roomsTested: now.roomsTested, roomsPass: now.roomsPass,
  };
}
