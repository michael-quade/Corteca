import { roomAt } from "./plan";
import type { BirthRecord, Compass, DeviceRec, Door, Dwelling, Floor, Pin, RectM, Room, Site } from "./types";

// Server: what a technician's PATCH may change in the draft, checked field by field. Test points,
// photos, the gateway's own figures and the seal are only changed by their own routes.

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max) : "");
const n = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null);
const id = (v: unknown) => (typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v) ? v : null);
const MAX_M = 60;

function rect(v: unknown): RectM | undefined {
  const r = v as Partial<RectM> | null;
  if (!r || typeof r !== "object") return undefined;
  const x = n(r.x, 0, MAX_M), y = n(r.y, 0, MAX_M), w = n(r.w, 0.5, MAX_M), h = n(r.h, 0.5, MAX_M);
  return x === null || y === null || w === null || h === null ? undefined : { x, y, w, h };
}

function floor(v: unknown, deviceIds: Set<string>, photoIds: Set<string>): Floor | null {
  const f = v as Partial<Floor> | null;
  const fid = id(f?.id);
  const w = n(f?.w, 4, MAX_M), h = n(f?.h, 4, MAX_M), level = n(f?.level, -5, 40);
  if (!f || !fid || w === null || h === null || level === null) return null;
  const rooms: Room[] = (Array.isArray(f.rooms) ? f.rooms : []).slice(0, 40).flatMap((r) => {
    const rr = rect(r), rid = id((r as Room).id);
    return rr && rid ? [{ id: rid, name: str((r as Room).name, 40) || "Room", ...rr }] : [];
  });
  const doors: Door[] = (Array.isArray(f.doors) ? f.doors : []).slice(0, 80).flatMap((d) => {
    const x = n(d?.x, 0, MAX_M), y = n(d?.y, 0, MAX_M);
    return x === null || y === null ? [] : [{ x, y, vertical: !!d.vertical }];
  });
  const pins: Pin[] = (Array.isArray(f.pins) ? f.pins : []).flatMap((p) => {
    const x = n(p?.x, 0, MAX_M), y = n(p?.y, 0, MAX_M);
    return x === null || y === null || !deviceIds.has(p.deviceId) ? [] : [{ deviceId: p.deviceId, x, y }];
  });
  const trace = typeof f.tracePhotoId === "string" && photoIds.has(f.tracePhotoId) ? f.tracePhotoId : undefined;
  return { id: fid, name: str(f.name, 30) || "Floor", level, w, h, outline: rect(f.outline), rooms, doors, stairs: rect(f.stairs), pins, tracePhotoId: trace };
}

function site(v: unknown, cur: Site): Site {
  const s = v as Partial<Site>;
  const dwelling = (["House", "Apartment", "Townhouse"] as Dwelling[]).includes(s.dwelling as Dwelling) ? (s.dwelling as Dwelling) : cur.dwelling;
  const face = (["N", "E", "S", "W", ""] as (Compass | "")[]).includes(s.doorFaces as Compass) ? (s.doorFaces as Compass | "") : cur.doorFaces;
  const g = s.gps;
  const gps = g && n(g.lat, -90, 90) !== null && n(g.lon, -180, 180) !== null
    ? { lat: g.lat, lon: g.lon, accuracy: n(g.accuracy, 0, 100000) ?? 0 } : g === null ? undefined : cur.gps;
  return {
    address: s.address !== undefined ? str(s.address, 200) : cur.address,
    unit: s.unit !== undefined ? str(s.unit, 40) : cur.unit,
    dwelling, doorFaces: face,
    floors: n(s.floors, 1, 8) ?? cur.floors,
    gps,
  };
}

/** Applies a technician's patch to the draft; returns the changed field names (for the audit log). */
export function applyPatch(rec: BirthRecord, body: Record<string, unknown>): string[] {
  const changed: string[] = [];
  if (body.site && typeof body.site === "object") { rec.site = site(body.site, rec.site); changed.push("site"); }
  if (Array.isArray(body.devices)) {
    // Gateway / Beacons come from the gateway: only their room changes. Manual items can be added / removed.
    const incoming = new Map((body.devices as Partial<DeviceRec>[]).map((d) => [d?.id, d]));
    const kept: DeviceRec[] = rec.devices.filter((d) => !d.manual || incoming.has(d.id)).map((d) => ({ ...d, room: incoming.has(d.id) ? str(incoming.get(d.id)!.room, 40) : d.room }));
    for (const d of body.devices as Partial<DeviceRec>[]) {
      const did = id(d?.id);
      if (did && d.manual && !kept.some((k) => k.id === did) && kept.length < 30) {
        kept.push({ id: did, kind: "other", label: str(d.label, 40) || "Other equipment", model: "", serial: str(d.serial, 40), room: str(d.room, 40), manual: true });
      }
    }
    rec.devices = kept;
    changed.push("devices");
  }
  if (Array.isArray(body.floors)) {
    const devs = new Set(rec.devices.map((d) => d.id)), photos = new Set(rec.photos.map((p) => p.id));
    rec.floors = (body.floors as unknown[]).slice(0, 8).map((f) => floor(f, devs, photos)).filter((f): f is Floor => !!f);
    // Points follow their floor; a renamed / moved room takes its points' room name with it.
    const byId = new Map(rec.floors.map((f) => [f.id, f]));
    rec.points = rec.points.filter((p) => byId.has(p.floorId)).map((p) => ({ ...p, room: roomAt(byId.get(p.floorId)!, p.x, p.y)?.name ?? "" }));
    changed.push("floors");
  }
  const t = n(body.targetMbps, 10, 10000);
  if (t !== null) { rec.targetMbps = Math.round(t); changed.push("targetMbps"); }
  if (typeof body.phoneMac === "string" && /^([0-9A-F]{2}-){5}[0-9A-F]{2}$/i.test(body.phoneMac)) { rec.phoneMac = body.phoneMac.toUpperCase(); changed.push("phoneMac"); }
  if (typeof body.note === "string") { rec.note = str(body.note, 1000); changed.push("note"); }
  return changed;
}

/**
 * A check-up's changes: device pins (moved to where they are today; rooms and walls stay as
 * sealed), which pins were looked at, the walk-test phone, target and note.
 */
export function applyCheckupPatch(rec: BirthRecord, body: Record<string, unknown>): string[] {
  const changed: string[] = [];
  const ck = rec.checkup!;
  if (Array.isArray(body.floors)) {
    const sent = new Map((body.floors as Floor[]).filter((f) => f && typeof f.id === "string").map((f) => [f.id, f]));
    rec.floors = rec.floors.map((f) => {
      const s = sent.get(f.id);
      if (!s || !Array.isArray(s.pins)) return f;
      const pins = f.pins.map((p) => {
        const q = s.pins.find((x) => x && x.deviceId === p.deviceId);
        if (!q || !Number.isFinite(q.x) || !Number.isFinite(q.y)) return p;
        return { ...p, x: Math.min(Math.max(q.x, 0), f.w), y: Math.min(Math.max(q.y, 0), f.h) };
      });
      return { ...f, pins };
    });
    changed.push("pins");
  }
  if (body.placement && typeof body.placement === "object") {
    const pinned = new Set(rec.floors.flatMap((f) => f.pins.map((p) => p.deviceId)));
    for (const [id, v] of Object.entries(body.placement as Record<string, unknown>)) {
      if (pinned.has(id) && (v === "same" || v === "moved")) ck.placement[id] = v;
    }
    changed.push("placement");
  }
  const rest: Record<string, unknown> = {};
  for (const k of ["targetMbps", "phoneMac", "note"]) if (k in body) rest[k] = body[k];
  return [...changed, ...applyPatch(rec, rest)];
}
