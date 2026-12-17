import type { NextRequest } from "next/server";
import { prisma } from "@/web/lib/prisma";
import { operatorName } from "./access";
import { StoreError, loadDraft } from "./store";
import type { BirthRecord, CheckupRecord } from "./types";
import { LOCK_HEADER, lockIsLive, type Lock } from "./workShared";

// Server: who is working on what. Any signed-in dashboard user may create a home's certificate
// (one per home) or run a check-up of it; the Birth Cert flow's requests carry ?cert=<id> or
// ?checkup=<id> and use the user's own Corteca token. One browser tab at a time holds the work
// open (`lock`); someone else is told who has it and since when, and may take over.

export interface Work {
  kind: "cert" | "checkup";
  certId: string;
  checkupId?: string;
  networkId: string;
  user: string;
  token: string;
}

export function lockedError(l: Lock): StoreError {
  const since = new Date(l.since).toISOString();
  return new StoreError(`${l.by} has this open.`, 409, { locked: true, lockedBy: l.by, since });
}

/** A new lock for `lockId`, or the error saying who holds it (unless taking over or it's stale). */
export function acquire(current: unknown, lockId: string, user: string, takeOver: boolean): Lock {
  const now = new Date().toISOString();
  const l = current as Lock | null;
  if (l && l.id === lockId) return { ...l, at: now };
  if (lockIsLive(l) && !takeOver) throw lockedError(l);
  return { id: lockId, by: user, since: now, at: now };
}

/** The work behind a Birth Cert flow request. Writes must come from the tab holding the lock. */
export async function workFrom(req: NextRequest, write = true): Promise<Work> {
  const token = req.cookies.get("corteca_token")?.value;
  if (!token) throw new StoreError("Sign in again to continue.", 401);
  const user = operatorName(req);
  const lockId = req.headers.get(LOCK_HEADER) ?? "";
  const checkupId = req.nextUrl.searchParams.get("checkup");
  const certId = req.nextUrl.searchParams.get("cert");
  let lock: unknown;
  let w: Work;
  if (checkupId) {
    const ck = await prisma.birthCertCheckup.findUnique({ where: { id: checkupId }, include: { cert: true } });
    if (!ck) throw new StoreError("This check-up was discarded.", 404, { gone: true });
    if (ck.status !== "draft") throw new StoreError("This check-up is finished.", 409);
    lock = ck.lock;
    w = { kind: "checkup", certId: ck.certId, checkupId, networkId: ck.cert.networkId, user, token };
  } else if (certId) {
    const c = await prisma.birthCert.findUnique({ where: { id: certId } });
    if (!c) throw new StoreError("This install was discarded.", 404, { gone: true });
    if (c.status !== "draft") throw new StoreError("This certificate is sealed.", 409);
    lock = c.lock;
    w = { kind: "cert", certId, networkId: c.networkId, user, token };
  } else throw new StoreError("Bad request", 400);
  const l = lock as Lock | null;
  if (write && (!l || l.id !== lockId)) {
    if (l && l.id !== lockId) throw new StoreError(`${l.by} has taken this over.`, 409, { locked: true, takenOver: true, lockedBy: l.by, since: l.since });
    throw new StoreError("Open this again from the Birth Cert screen.", 409);
  }
  return w;
}

async function checkupDraft(w: Work): Promise<CheckupRecord> {
  const ck = await prisma.birthCertCheckup.findUnique({ where: { id: w.checkupId! } });
  if (!ck?.draft) throw new StoreError("No such check-up.", 404);
  return ck.draft as unknown as CheckupRecord;
}

/**
 * The record the flow's screens work on. A check-up is shown as a BirthRecord (its floors, points,
 * devices, phone, target) with `checkup` set, so the phone, walk and coverage screens serve both.
 */
export async function loadWork(w: Work): Promise<BirthRecord> {
  if (w.kind === "cert") return loadDraft(w.certId);
  const ck = await checkupDraft(w);
  return {
    id: w.certId, networkId: w.networkId, workOrder: "", revision: ck.revision, status: "draft",
    createdAt: ck.startedAt, startedAt: ck.startedAt, technicianId: ck.by, site: ck.site,
    devices: ck.devices, photos: [], floors: ck.floors, targetMbps: ck.targetMbps, phoneMac: ck.phoneMac,
    points: ck.points, note: ck.note, line: ck.line ?? undefined,
    checkup: { placement: ck.placement, installFloors: ck.installFloors },
  };
}

/** Saves the flow's record (a check-up keeps only what a check-up may change) and touches the lock. */
export async function saveWork(w: Work, rec: BirthRecord) {
  const at = new Date().toISOString();
  if (w.kind === "cert") {
    const c = await prisma.birthCert.findUnique({ where: { id: w.certId }, select: { lock: true } });
    const { checkup: _view, ...plain } = rec;
    await prisma.birthCert.update({ where: { id: w.certId }, data: { draft: plain as object, lock: c?.lock ? { ...(c.lock as object), at } : undefined } });
    return;
  }
  const row = await prisma.birthCertCheckup.findUnique({ where: { id: w.checkupId! }, select: { draft: true, lock: true } });
  const ck = row?.draft as unknown as CheckupRecord;
  const next: CheckupRecord = {
    ...ck, floors: rec.floors, points: rec.points, phoneMac: rec.phoneMac, note: rec.note,
    targetMbps: rec.targetMbps, placement: rec.checkup?.placement ?? ck.placement,
  };
  await prisma.birthCertCheckup.update({ where: { id: w.checkupId! }, data: { draft: next as object, lock: row?.lock ? { ...(row.lock as object), at } : undefined } });
}
