// Client + server: how a browser holds a certificate or check-up open (work.ts).

/** Sent with every write: the lock id this browser tab got when it opened the work. */
export const LOCK_HEADER = "x-bc-lock";
/** A lock nobody has written under for this long can be opened without taking over. */
export const LOCK_STALE_MIN = 30;

export interface Lock { id: string; by: string; since: string; at: string }

/** What the Birth Cert flow is working on: an install (the certificate) or a check-up of it. */
export type WorkKind = "install" | "checkup";

export function lockIsLive(l: Lock | null | undefined, now = Date.now()): l is Lock {
  return !!l && now - Date.parse(l.at) < LOCK_STALE_MIN * 60_000;
}
