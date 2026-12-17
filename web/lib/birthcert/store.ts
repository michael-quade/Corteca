import { prisma } from "@/web/lib/prisma";
import { newId } from "./access";
import { sha256 } from "./seal";
import type { BirthRecord } from "./types";

// Server: certificate rows, drafts and files in Postgres (Neon free plan, 0.5 GB in all), with a
// storage budget per certificate so ~100–200 installs fit.

export const LIMITS = {
  /** Photos are shrunk to ~150 KB in the browser; anything bigger is refused. */
  photoBytes: 250 * 1024,
  photos: 24,
  signatureBytes: 200 * 1024,
  /** Everything one certificate stores, all revisions (photos are shared between revisions). */
  certBytes: 6 * 1024 * 1024,
};

export class StoreError extends Error {
  constructor(message: string, readonly status = 400, readonly extra: Record<string, unknown> = {}) { super(message); }
}

export async function certOrThrow(id: string) {
  const c = await prisma.birthCert.findUnique({ where: { id } });
  if (!c) throw new StoreError("No such certificate.", 404);
  return c;
}

export async function loadDraft(certId: string): Promise<BirthRecord> {
  const c = await certOrThrow(certId);
  if (c.status !== "draft" || !c.draft) throw new StoreError("This certificate is sealed.", 409);
  return c.draft as unknown as BirthRecord;
}

export async function saveDraft(rec: BirthRecord) {
  await prisma.birthCert.update({ where: { id: rec.id }, data: { draft: rec as object } });
}

export async function bytesUsed(certId: string): Promise<number> {
  const r = await prisma.birthCertFile.aggregate({ where: { certId, deletedAt: null }, _sum: { size: true } });
  return r._sum.size ?? 0;
}

export async function addFile(certId: string, kind: string, mime: string, data: Buffer, opts: { checkBudget?: boolean } = {}) {
  if (opts.checkBudget !== false && (await bytesUsed(certId)) + data.length > LIMITS.certBytes) {
    throw new StoreError("This certificate has used its storage allowance. Remove a photo first.", 413);
  }
  const id = newId(12);
  const hash = sha256(data);
  await prisma.birthCertFile.create({ data: { id, certId, kind, mime, size: data.length, sha256: hash, data } });
  return { id, sha256: hash, size: data.length };
}

export async function readFile(certId: string, id: string) {
  const f = await prisma.birthCertFile.findUnique({ where: { id } });
  return f && f.certId === certId ? f : null;
}

/** A photo the draft no longer uses (retaken, or removed before sealing) and no sealed revision holds. */
export async function dropUnsealedFile(certId: string, id: string) {
  const revs = await prisma.birthCertRevision.findMany({ where: { certId }, select: { fileIds: true } });
  const sealed = revs.some((r) => Object.values(r.fileIds as Record<string, string>).includes(id));
  if (!sealed) await prisma.birthCertFile.deleteMany({ where: { id, certId } });
}

/** Certificate id from the home's gateway MAC: "IBC-A8FB40AEF5C3", random tail if that's taken. */
export async function newCertId(networkId: string): Promise<string> {
  const base = `IBC-${networkId.toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, 20) || newId(4).toUpperCase()}`;
  // A home gets another certificate after one is retired: IBC-<MAC>, then -2, -3, …
  for (let n = 1; n < 100; n++) {
    const id = n === 1 ? base : `${base}-${n}`;
    if (!(await prisma.birthCert.findUnique({ where: { id } }))) return id;
  }
  return `${base}-${newId(3).toUpperCase().replace(/[^A-Z0-9]/g, "X")}`;
}
