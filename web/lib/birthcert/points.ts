import { roomAt } from "./plan";
import { median } from "./summary";
import type { BirthRecord, PhoneSample, TestPoint } from "./types";

// A walk-test point from the gateway samples read while the phone stood there (see scoring.md).
// The gateway refreshes a station's figures about every 5 s and they swing (signal ±7 dB, rate
// ±25 % within a minute on demo2), so a point needs SAMPLES_WANTED distinct refreshes and takes
// their median. Client + server safe.

export const SAMPLES_WANTED = 3;
/** Read the gateway this often during a point. */
export const SAMPLE_EVERY_MS = 2500;
/** Give up on a point after this long. */
export const POINT_TIMEOUT_MS = 30_000;

/** Distinct gateway refreshes (by the gateway's own TimeStamp). */
export function distinctSamples(samples: PhoneSample[]): PhoneSample[] {
  const seen = new Set<string>();
  return samples.filter((s) => (seen.has(s.ts) ? false : (seen.add(s.ts), true)));
}

export type PointProblem = "few-samples" | "roamed" | "outside-room" | null;

export function pointProblem(rec: BirthRecord, floorId: string, x: number, y: number, samples: PhoneSample[]): PointProblem {
  const f = rec.floors.find((q) => q.id === floorId);
  if (!f || !roomAt(f, x, y)) return "outside-room";
  const d = distinctSamples(samples);
  if (d.length < SAMPLES_WANTED) return "few-samples";
  if (new Set(d.map((s) => s.apMac)).size > 1) return "roamed";
  return null;
}

export function buildPoint(rec: BirthRecord, id: string, floorId: string, x: number, y: number, samples: PhoneSample[]): TestPoint {
  const f = rec.floors.find((q) => q.id === floorId)!;
  const d = distinctSamples(samples);
  const last = d[d.length - 1];
  const ap = rec.devices.find((dev) => dev.id === last.apMac);
  return {
    id, floorId, x, y,
    n: rec.points.filter((p) => p.floorId === floorId).reduce((m, p) => Math.max(m, p.n), 0) + 1,
    room: roomAt(f, x, y)?.name ?? "",
    signalDbm: Math.round(median(d.map((s) => s.ewmaSignalDbm ?? s.signalDbm))),
    linkMbps: Math.round(median(d.map((s) => s.estMbps))),
    band: last.band,
    channel: last.channel,
    apMac: last.apMac,
    apLabel: ap?.label ?? last.apMac,
    at: last.readAt,
    samples: d,
  };
}
