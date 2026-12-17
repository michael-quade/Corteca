import type { NextRequest } from "next/server";
import { prisma } from "@/web/lib/prisma";
import { json, operatorToken, routeError } from "@/web/lib/birthcert/http";
import type { CheckupRecord } from "@/web/lib/birthcert/types";
import { certView } from "@/web/lib/birthcert/view";

// GET: one check-up for its history view — the check-up's placement and walk test, its result, and
// the sealed install it was compared with (floors, points, devices) for the then / now maps.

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
