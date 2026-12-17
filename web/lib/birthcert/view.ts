import { prisma } from "@/web/lib/prisma";
import { verifyManifest, type Manifest, type Verification } from "./seal";
import { StoreError } from "./store";
import { summarise, type Summary } from "./summary";
import type { BirthRecord } from "./types";

// Server: one sealed revision as the certificate pages show it (operator and homeowner), and
// reading its files by manifest path.

export interface CertView {
  certificateId: string;
  networkId: string;
  record: BirthRecord;
  manifest: Manifest;
  summary: Summary;
  verification: Verification;
  revisions: { revision: number; sealedAt: string; seal: string }[];
  /** Photo ids removed on the homeowner's request (still in the seal). */
  deletedPhotos: string[];
}

async function revisionRow(certId: string, rev?: number) {
  const row = rev
    ? await prisma.birthCertRevision.findUnique({ where: { certId_revision: { certId, revision: rev } } })
    : await prisma.birthCertRevision.findFirst({ where: { certId }, orderBy: { revision: "desc" } });
  if (!row) throw new StoreError("No sealed certificate yet.", 404);
  return row;
}

/** Bytes of a sealed file by manifest path; "deleted" for a removed photo; null if gone. */
export async function sealedFile(certId: string, rev: number | undefined, path: string) {
  const row = await revisionRow(certId, rev);
  const fid = (row.fileIds as Record<string, string>)[path];
  if (!fid) return null;
  const f = await prisma.birthCertFile.findUnique({ where: { id: fid } });
  if (!f || f.certId !== certId) return null;
  if (f.deletedAt) return { deleted: true as const, mime: f.mime };
  return f.data ? { deleted: false as const, mime: f.mime, data: Buffer.from(f.data) } : null;
}

export async function certView(certId: string, rev?: number, expectSeal?: string): Promise<CertView> {
  const row = await revisionRow(certId, rev);
  const cert = await prisma.birthCert.findUnique({ where: { id: certId } });
  const manifest = row.manifest as unknown as Manifest;
  const fileIds = row.fileIds as Record<string, string>;
  const ids = Object.values(fileIds);
  const files = await prisma.birthCertFile.findMany({ where: { id: { in: ids } } });
  const byId = new Map(files.map((f) => [f.id, f]));
  const verification = await verifyManifest(manifest, async (path) => {
    const f = byId.get(fileIds[path]);
    if (!f || f.certId !== certId) return null;
    if (f.deletedAt) return "deleted";
    return f.data ? Buffer.from(f.data) : null;
  }, expectSeal);
  // Show what the seal covers: the sealed certificate.json, not the row's copy of it.
  const certFile = byId.get(fileIds["certificate.json"]);
  let record = row.record as unknown as BirthRecord;
  try { if (certFile?.data) record = JSON.parse(Buffer.from(certFile.data).toString("utf8")); } catch { /* fall back to the row */ }
  const revs = await prisma.birthCertRevision.findMany({ where: { certId }, orderBy: { revision: "asc" }, select: { revision: true, sealedAt: true, seal: true } });
  return {
    certificateId: certId,
    networkId: cert?.networkId ?? record.networkId,
    record,
    manifest,
    summary: summarise(record),
    verification,
    revisions: revs.map((r) => ({ revision: r.revision, sealedAt: r.sealedAt.toISOString(), seal: r.seal })),
    deletedPhotos: files.filter((f) => f.kind === "photo" && f.deletedAt).map((f) => f.id),
  };
}
