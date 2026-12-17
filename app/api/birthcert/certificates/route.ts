import type { NextRequest } from "next/server";
import { prisma } from "@/web/lib/prisma";
import { normMac } from "@/web/lib/birthcert/gatewayRead";
import { json, operatorToken, routeError } from "@/web/lib/birthcert/http";

// GET: installation certificates, newest change first; ?network=<gateway MAC> for one home (with
// who has it open and any check-up in progress — the Birth Cert home screen and the MCP summary;
// the current certificate first, then retired ones newest first).
// Certificates are created by POST /api/birthcert/start.

export async function GET(req: NextRequest) {
  const t = operatorToken(req);
  if (typeof t !== "string") return t;
  try {
    const network = req.nextUrl.searchParams.get("network");
    const rows = await prisma.birthCert.findMany({
      where: network ? { networkId: normMac(network) } : undefined,
      orderBy: { updatedAt: "desc" },
      take: 500,
      select: {
        id: true, networkId: true, workOrder: true, status: true, revision: true, summary: true, lock: true, retired: true,
        createdBy: true, createdAt: true, updatedAt: true,
        checkups: { orderBy: { at: "desc" }, take: network ? 20 : 1, select: { id: true, at: true, by: true, status: true, finishedAt: true, lock: true, result: true } },
      },
    });
    // Current (not retired) first; retired ones keep their order after it.
    rows.sort((a, b) => Number(a.status === "retired") - Number(b.status === "retired"));
    const certificates = rows.map(({ checkups, ...c }) => ({
      ...c,
      checkups: checkups.map((k) => {
        const r = k.result as { flags?: string[]; roomsPass?: number; roomsTested?: number; moved?: unknown[] } | null;
        return { id: k.id, at: k.at, by: k.by, status: k.status, finishedAt: k.finishedAt, lock: k.lock, flags: r?.flags?.length ?? null, roomsPass: r?.roomsPass ?? null, roomsTested: r?.roomsTested ?? null, moved: r?.moved?.length ?? null };
      }),
    }));
    return json({ certificates });
  } catch (e) { return routeError(e, "list"); }
}
