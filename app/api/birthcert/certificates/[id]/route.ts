import type { NextRequest } from "next/server";
import { prisma } from "@/web/lib/prisma";
import { json, operatorToken, routeError } from "@/web/lib/birthcert/http";
import { summarise } from "@/web/lib/birthcert/summary";
import { certView } from "@/web/lib/birthcert/view";
import { discardInstall } from "@/web/lib/birthcert/manage";
import { LOCK_HEADER } from "@/web/lib/birthcert/workShared";
import type { BirthRecord } from "@/web/lib/birthcert/types";

// One certificate (operator): the latest (or ?rev=) sealed revision with its seal check, the draft
// in progress if any (and who has it open), audit log and check-ups. DELETE: discards an install
// that isn't sealed (header x-bc-lock = this tab; ?takeOver=1 if someone else has it open).

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const t = operatorToken(req);
  if (typeof t !== "string") return t;
  const { id } = await params;
  try {
    const cert = await prisma.birthCert.findUnique({ where: { id } });
    if (!cert) return json({ error: "No such certificate." }, 404);
    const rev = Number(req.nextUrl.searchParams.get("rev")) || undefined;
    const sealedCount = await prisma.birthCertRevision.count({ where: { certId: id } });
    const view = sealedCount ? await certView(id, rev) : null;
    const draft = cert.status === "draft" ? (cert.draft as unknown as BirthRecord) : null;
    const [auditRows, checkups] = await Promise.all([
      prisma.birthCertAudit.findMany({ where: { certId: id }, orderBy: { id: "desc" }, take: 300 }),
      prisma.birthCertCheckup.findMany({ where: { certId: id }, orderBy: { at: "desc" }, take: 50, select: { id: true, revision: true, at: true, by: true, status: true, finishedAt: true, result: true, lock: true } }),
    ]);
    return json({
      cert: { id: cert.id, networkId: cert.networkId, workOrder: cert.workOrder, status: cert.status, revision: cert.revision, createdBy: cert.createdBy, createdAt: cert.createdAt, lock: cert.lock, retired: cert.retired },
      view,
      draft: draft ? { record: draft, summary: summarise(draft) } : null,
      audit: auditRows, checkups,
    });
  } catch (e) { return routeError(e, "get"); }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const t = operatorToken(req);
  if (typeof t !== "string") return t;
  const { id } = await params;
  try {
    await discardInstall(id, req.headers.get(LOCK_HEADER) ?? "", req.nextUrl.searchParams.get("takeOver") === "1");
    return json({ discarded: id });
  } catch (e) { return routeError(e, "discard"); }
}
