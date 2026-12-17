import { Prisma } from "@prisma/client";
import type { NextRequest } from "next/server";
import { prisma } from "@/web/lib/prisma";
import { audit } from "@/web/lib/birthcert/access";
import { compareWalk } from "@/web/lib/birthcert/checkupWalk";
import { readInventory } from "@/web/lib/birthcert/gatewayRead";
import { json, routeError } from "@/web/lib/birthcert/http";
import { StoreError } from "@/web/lib/birthcert/store";
import type { CheckupRecord } from "@/web/lib/birthcert/types";
import { certView } from "@/web/lib/birthcert/view";
import { workFrom } from "@/web/lib/birthcert/work";

// POST ?checkup=: finishes a check-up — today's placement and walk test against the sealed install,
// plus a fresh read of the equipment (APs online, backhaul, fiber). Not sealed; kept for history.
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const w = await workFrom(req);
    if (w.kind !== "checkup") throw new StoreError("Bad request", 400);
    const row = await prisma.birthCertCheckup.findUnique({ where: { id: w.checkupId! } });
    const ck = row!.draft as unknown as CheckupRecord;
    if (!ck.points.length) throw new StoreError("Test at least one room first.", 409);
    const install = (await certView(w.certId, ck.revision)).record;
    const inv = await readInventory(w.token, w.networkId).catch(() => null);
    const result = compareWalk(install, ck, inv?.devices ?? null, inv?.line);
    if (!inv) result.flags.push("The gateway couldn't be read when the check-up finished, so equipment wasn't compared.");
    await prisma.birthCertCheckup.update({
      where: { id: w.checkupId! },
      data: { status: "done", result: result as object, finishedAt: new Date(), lock: Prisma.DbNull },
    });
    await audit(w.certId, "user", w.user, "checkup.finished", `${result.roomsPass} of ${result.roomsTested} rooms, ${result.moved.length} moved, ${result.flags.length} flag(s)`);
    return json({ result });
  } catch (e) { return routeError(e, "finish"); }
}
