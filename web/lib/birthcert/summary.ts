// Coverage verdicts and photo completeness. Ported from the prototype's Summarize() (model.go):
// each room scores as its WORST test point and passes if that point reaches the target.
// Here the measure is the gateway's link rate, not a throughput test (see scoring.md).

import { SHOTS, SHOT_NAME, type BirthRecord, type TestPoint } from "./types";

export interface RoomResult {
  floorId: string;
  floor: string;
  room: string;
  points: number;
  signalDbm: number;
  linkMbps: number;
  band: string;
  apLabel: string;
  pass: boolean;
  tested: boolean;
}

export interface Summary {
  rooms: RoomResult[];
  roomsTested: number;
  roomsPass: number;
  roomsTotal: number;
  floorsTested: number;
  photosTaken: number;
  photosRequired: number;
  photosMissing: string[];
}

export function summarise(r: Pick<BirthRecord, "floors" | "points" | "photos" | "devices" | "targetMbps">): Summary {
  const s: Summary = { rooms: [], roomsTested: 0, roomsPass: 0, roomsTotal: 0, floorsTested: 0, photosTaken: 0, photosRequired: 0, photosMissing: [] };
  const floorsWithPoints = new Set<string>();
  for (const f of r.floors) {
    for (const room of f.rooms) {
      let worst: TestPoint | null = null, n = 0;
      for (const p of r.points) {
        if (p.floorId !== f.id || p.room !== room.name) continue;
        n++;
        if (!worst || p.linkMbps < worst.linkMbps) worst = p;
        floorsWithPoints.add(f.id);
      }
      const rr: RoomResult = {
        floorId: f.id, floor: f.name, room: room.name, points: n,
        signalDbm: worst?.signalDbm ?? 0, linkMbps: worst ? Math.round(worst.linkMbps) : 0,
        band: worst?.band ?? "", apLabel: worst?.apLabel ?? "", tested: n > 0, pass: false,
      };
      if (rr.tested) {
        rr.pass = rr.linkMbps >= r.targetMbps;
        s.roomsTested++;
        if (rr.pass) s.roomsPass++;
      }
      s.rooms.push(rr);
      s.roomsTotal++;
    }
  }
  s.floorsTested = floorsWithPoints.size;
  const have = new Set(r.photos.map((p) => `${p.deviceId}/${p.shot}`));
  s.photosTaken = r.photos.filter((p) => p.shot !== "trace").length;
  for (const d of r.devices) {
    for (const shot of SHOTS[d.kind] ?? []) {
      s.photosRequired++;
      if (!have.has(`${d.id}/${shot}`)) s.photosMissing.push(`${d.label}: ${SHOT_NAME[shot]}`);
    }
  }
  return s;
}

/** Headline kept on the certificate row for the list views. */
export interface CertHeadline {
  roomsPass: number;
  roomsTested: number;
  roomsTotal: number;
  floors: number;
  targetMbps: number;
  address: string;
  technicianId: string;
  seal: string;
  sealedAt: string;
}

export function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
