import { Prisma } from "@prisma/client";
import { prisma } from "@/web/lib/prisma";
import { audit } from "./access";
import { StoreError } from "./store";
import { lockedError } from "./work";
import { lockIsLive, type Lock } from "./workShared";

// Server: starting over. An install that isn't sealed can be discarded (the draft, its photos and
// audit go; the home can create a new one). A sealed certificate is never deleted: it is retired
// (who, when, why), stays readable with its seal, and the home can get a new certificate. An
// unfinished check-up can be discarded; finished ones stay. Someone else holding the work open
// must be taken over first (same rule as opening it, work.ts).

export interface Retired { at: string; by: string; reason: string }
export const REASON_MAX = 300;

/** Throws who has it open, unless it's this tab, the lock is stale, or the caller takes over. */
function checkLock(lock: unknown, lockId: string, takeOver: boolean) {
  const l = lock as Lock | null;
  if (l && l.id !== lockId && lockIsLive(l) && !takeOver) throw lockedError(l);
}

/** Deletes an install that isn't sealed, with everything stored for it. */
export async function discardInstall(certId: string, lockId: string, takeOver: boolean) {
  const c = await prisma.birthCert.findUnique({ where: { id: certId }, select: { status: true, lock: true } });
  if (!c) throw new StoreError("This install was already discarded.", 404);
  if (c.status !== "draft") throw new StoreError("A sealed certificate can't be discarded. Retire it instead.", 409);
  checkLock(c.lock, lockId, takeOver);
  // Files, audit, revisions and check-ups go with it (ON DELETE CASCADE).
  await prisma.birthCert.delete({ where: { id: certId } });
}

/** Deletes a check-up that isn't finished; the certificate's audit log notes it. */
export async function discardCheckup(certId: string, checkupId: string, lockId: string, takeOver: boolean, user: string) {
  const k = await prisma.birthCertCheckup.findUnique({ where: { id: checkupId }, select: { certId: true, status: true, lock: true, at: true } });
  if (!k || k.certId !== certId) throw new StoreError("This check-up was already discarded.", 404);
  if (k.status !== "draft") throw new StoreError("A finished check-up stays in the history.", 409);
  checkLock(k.lock, lockId, takeOver);
  await prisma.birthCertCheckup.delete({ where: { id: checkupId } });
  await audit(certId, "user", user, "checkup.discarded", `check-up started ${k.at.toISOString()}`);
}

/** Retires a sealed certificate (any check-up in progress is discarded). */
export async function retireCert(certId: string, reason: string, user: string): Promise<Retired> {
  const why = reason.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, REASON_MAX);
  if (why.length < 3) throw new StoreError("Say why it's being retired.");
  const c = await prisma.birthCert.findUnique({ where: { id: certId }, select: { status: true } });
  if (!c) throw new StoreError("No such certificate.", 404);
  if (c.status === "retired") throw new StoreError("This certificate is already retired.", 409);
  if (c.status !== "sealed") throw new StoreError("Only a sealed certificate can be retired. Discard the install instead.", 409);
  const retired: Retired = { at: new Date().toISOString(), by: user, reason: why };
  await prisma.$transaction([
    prisma.birthCertCheckup.deleteMany({ where: { certId, status: "draft" } }),
    prisma.birthCert.update({ where: { id: certId }, data: { status: "retired", retired: retired as object, lock: Prisma.DbNull } }),
  ]);
  await audit(certId, "user", user, "record.retired", why);
  return retired;
}
