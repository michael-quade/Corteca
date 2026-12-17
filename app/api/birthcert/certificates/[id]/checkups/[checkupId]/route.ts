import type { NextRequest } from "next/server";
import { prisma } from "@/web/lib/prisma";
import { json, operatorToken, routeError } from "@/web/lib/birthcert/http";
import type { CheckupRecord } from "@/web/lib/birthcert/types";
import { certView } from "@/web/lib/birthcert/view";
import { operatorName } from "@/web/lib/birthcert/access";
import { discardCheckup } from "@/web/lib/birthcert/manage";
import { LOCK_HEADER } from "@/web/lib/birthcert/workShared";

// GET: one check-up for its history view — the check-up's placement and walk test, its result, and
// the sealed install it was compared with (floors, points, devices) for the then / now maps.
// DELETE: discards a check-up that isn't finished (x-bc-lock / ?takeOver=1 as for an install).

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string; checkupId: string }> }) {
  const t = operatorToken(req);
  if (typeof t !== "string") return t;
  const { id, checkupId } = await params;
  try {
    const ck = await prisma.birthCertCheckup.findUnique({ where: { id: checkupId } });
    if (!ck || ck.certId !== id) return json({ error: "No such check-up." }, 404);
    const install = (await certView(id, ck.revision)).record;
    const draft = ck.draft as unknown as CheckupRecord | null;
    return json({
      checkup: { id: ck.id, revision: ck.revision, at: ck.at, by: ck.by, status: ck.status, finishedAt: ck.finishedAt, result: ck.result, lock: ck.lock, record: draft },
      install: { id: install.id, networkId: install.networkId, revision: install.revision, sealedAt: install.sealedAt, site: install.site, floors: install.floors, points: install.points, devices: install.devices, targetMbps: install.targetMbps },
    });
  } catch (e) { return routeError(e, "checkup"); }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string; checkupId: string }> }) {
  const t = operatorToken(req);
  if (typeof t !== "string") return t;
  const { id, checkupId } = await params;
  try {
    await discardCheckup(id, checkupId, req.headers.get(LOCK_HEADER) ?? "", req.nextUrl.searchParams.get("takeOver") === "1", operatorName(req));
    return json({ discarded: checkupId });
  } catch (e) { return routeError(e, "discard-checkup"); }
}
