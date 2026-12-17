import { Prisma } from "@prisma/client";
import { prisma } from "@/web/lib/prisma";
import { audit } from "./access";
import { encodePng } from "./pngEncode";
import { PX, heatPixels, svg } from "./plan";
import { buildManifest, sealTime, sha256, type Manifest } from "./seal";
import { LIMITS, StoreError, addFile, loadDraft } from "./store";
import { summarise, type CertHeadline } from "./summary";
import type { BirthRecord, Floor } from "./types";

// Server: sealing a draft into an immutable revision (prototype seal.go handleSeal). Plans are
// rendered here from the record (never taken from the phone as SVG). Releases the lock (work.ts).

export interface SealInput {
  acks: boolean[];
  customerName: string;
  /** data:image/png;base64,… from the signature pad. */
  signature: string;
  note?: string;
}

/** The sealed floor plan: heatmap, rooms, doors, stairs, device pins (white). */
export function planSvg(rec: BirthRecord, f: Floor): string {
  const px = heatPixels(f, rec.points, rec.targetMbps);
  const heat = px ? `data:image/png;base64,${encodePng(px.w, px.h, px.data).toString("base64")}` : null;
  return svg(f, { devices: rec.devices, heat, pinStyle: "white", doorFaces: rec.site.doorFaces }, `width="${f.w * PX}" height="${f.h * PX}"`);
}

function auditText(rows: { at: Date; role: string; actor: string; action: string; detail: string }[]): string {
  return rows.map((r) => `${r.at.toISOString()}\t${r.role}\t${r.actor}\t${r.action}\t${r.detail}`).join("\n") + "\n";
}

export async function sealDraft(certId: string, input: SealInput, actor: string): Promise<Manifest> {
  const rec = await loadDraft(certId);
  if (input.acks.length < 3 || !input.acks[0] || !input.acks[1]) throw new StoreError("The customer needs to confirm the first two statements.");
  const sig = Buffer.from(input.signature.replace(/^data:image\/png;base64,/, ""), "base64");
  if (sig.length < 100 || sig.length > LIMITS.signatureBytes || sig.subarray(0, 4).toString("binary") !== "\x89PNG") {
    throw new StoreError("The customer's signature is missing.");
  }
  if (!rec.points.length) throw new StoreError("Run the walk test before sealing.");

  if (input.note !== undefined) rec.note = input.note.slice(0, 1000);
  if (!input.acks[2]) {
    // No consent to keep photos: they go before sealing.
    rec.photos = [];
    rec.floors = rec.floors.map((f) => ({ ...f, tracePhotoId: undefined }));
  }
  const sealedAt = sealTime();
  const startedAt = rec.startedAt ? Date.parse(rec.startedAt) : Date.parse(rec.createdAt);
  rec.status = "sealed";
  rec.sealedAt = sealedAt;
  rec.signOff = {
    acks: input.acks.slice(0, 3), photosConsent: !!input.acks[2], customerName: input.customerName.slice(0, 80),
    signedAt: sealedAt, durationMin: Math.max(0, Math.round((Date.parse(sealedAt) - startedAt) / 60000)),
  };
  await audit(certId, "user", actor, "record.sealing", `${certId} rev ${rec.revision}`);

  const files: Record<string, string> = {};
  const fileIds: Record<string, string> = {};
  const put = async (path: string, kind: string, mime: string, data: Buffer) => {
    const f = await addFile(certId, kind, mime, data, { checkBudget: false });
    files[path] = f.sha256;
    fileIds[path] = f.id;
  };
  await put("certificate.json", "certificate", "application/json", Buffer.from(JSON.stringify(rec, null, 2)));
  await put("signature.png", "signature", "image/png", sig);
  const auditRows = await prisma.birthCertAudit.findMany({ where: { certId }, orderBy: { id: "asc" } });
  await put("audit.log", "audit", "text/plain", Buffer.from(auditText(auditRows)));
  for (const f of rec.floors) await put(`plans/${f.id}.svg`, "plan", "image/svg+xml", Buffer.from(planSvg(rec, f)));
  // Photos are already stored; hash what's there now (never trust the hash recorded at upload).
  const photoIds = new Set([...rec.photos.map((p) => p.id), ...rec.floors.map((f) => f.tracePhotoId).filter(Boolean) as string[]]);
  for (const id of photoIds) {
    const row = await prisma.birthCertFile.findUnique({ where: { id } });
    if (!row || row.certId !== certId || !row.data) throw new StoreError(`Photo ${id} is missing.`, 500);
    files[`photos/${id}.jpg`] = sha256(row.data);
    fileIds[`photos/${id}.jpg`] = id;
  }
  const manifest = buildManifest(certId, rec.revision, sealedAt, files);
  const s = summarise(rec);
  const headline: CertHeadline = {
    roomsPass: s.roomsPass, roomsTested: s.roomsTested, roomsTotal: s.roomsTotal, floors: rec.floors.length,
    targetMbps: rec.targetMbps, address: [rec.site.address, rec.site.unit].filter(Boolean).join(", "),
    technicianId: rec.technicianId, seal: manifest.seal, sealedAt,
  };
  await prisma.$transaction([
    prisma.birthCertRevision.create({
      data: { certId, revision: rec.revision, sealedAt: new Date(sealedAt), record: rec as object, manifest: manifest as object, fileIds, seal: manifest.seal },
    }),
    prisma.birthCert.update({ where: { id: certId }, data: { status: "sealed", draft: Prisma.DbNull, lock: Prisma.DbNull, summary: headline as object } }),
  ]);
  // Photos the customer didn't agree to keep, and retaken shots, are no longer needed.
  await dropOrphans(certId);
  await audit(certId, "user", actor, "record.sealed", `${certId} rev ${rec.revision} seal ${manifest.seal}`);
  return manifest;
}

/** Deletes photo rows no sealed revision and no draft refers to. */
async function dropOrphans(certId: string) {
  const revs = await prisma.birthCertRevision.findMany({ where: { certId }, select: { fileIds: true } });
  const used = new Set(revs.flatMap((r) => Object.values(r.fileIds as Record<string, string>)));
  await prisma.birthCertFile.deleteMany({ where: { certId, kind: "photo", id: { notIn: [...used] } } });
}
