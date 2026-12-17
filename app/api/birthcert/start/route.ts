import type { NextRequest } from "next/server";
import { prisma } from "@/web/lib/prisma";
import { audit, newId, operatorName } from "@/web/lib/birthcert/access";
import { GatewayReadError, inventoryDevices, normMac, readInventory } from "@/web/lib/birthcert/gatewayRead";
import { json, operatorToken, routeError } from "@/web/lib/birthcert/http";
import { StoreError, newCertId } from "@/web/lib/birthcert/store";
import { newRecord, type CheckupRecord, type Floor } from "@/web/lib/birthcert/types";
import { certView } from "@/web/lib/birthcert/view";
import { acquire } from "@/web/lib/birthcert/work";

// POST { network, mode: "install" | "checkup", lockId, takeOver? }: opens Birth Cert work for one
// home for the signed-in user. install: creates the home's certificate (one per home) or continues
// its draft. checkup: continues the open check-up of the sealed certificate, or starts one. Either
// way this browser tab gets the lock; someone else holding it → 409 with who and since, unless
// takeOver. Answers { kind, certId, checkupId? } for the flow's ?cert= / ?checkup=.
export const maxDuration = 60;

const NO_USP = "This gateway didn't answer over USP. It may be offline, or managed by the legacy Home Agent, which Birth Cert doesn't support yet.";

async function inventory(token: string, mac: string) {
  try { return await readInventory(token, mac); } catch (e) {
    if (e instanceof GatewayReadError) throw new StoreError(NO_USP, 502);
    throw e;
  }
}

export async function POST(req: NextRequest) {
  const token = operatorToken(req);
  if (typeof token !== "string") return token;
  const body = await req.json().catch(() => ({})) as { network?: string; mode?: string; lockId?: string; takeOver?: boolean };
  const mac = normMac(String(body.network ?? ""));
  const lockId = String(body.lockId ?? "");
  if (!/^([0-9A-F]{2}-){5}[0-9A-F]{2}$/.test(mac) || lockId.length < 8 || (body.mode !== "install" && body.mode !== "checkup")) return json({ error: "Bad request" }, 400);
  const user = operatorName(req);
  const takeOver = body.takeOver === true;
  try {
    // The home's current certificate; retired ones are history (manage.ts).
    const cert = await prisma.birthCert.findFirst({ where: { networkId: mac, status: { not: "retired" } }, orderBy: { createdAt: "desc" } });

    if (body.mode === "install") {
      if (cert?.status === "sealed") throw new StoreError("This home already has a sealed certificate. Start a check-up instead.", 409, { sealed: true });
      if (cert) {
        const lock = acquire(cert.lock, lockId, user, takeOver);
        await prisma.birthCert.update({ where: { id: cert.id }, data: { lock: lock as object } });
        if (takeOver) await audit(cert.id, "user", user, "record.taken-over", "");
        return json({ kind: "install", certId: cert.id });
      }
      const inv = await inventory(token, mac);
      if (!inv.devices.length) throw new StoreError("The gateway answered but listed no WiFi points (Data Elements). Birth Cert needs a USP gateway with EasyMesh Data Elements.", 502);
      const id = await newCertId(mac);
      const rec = newRecord({ id, networkId: mac, workOrder: "", technicianId: user });
      rec.gateway = inv.gateway;
      rec.devices = inventoryDevices(inv, mac);
      if (inv.line) rec.line = inv.line;
      const lock = acquire(null, lockId, user, false);
      await prisma.birthCert.create({ data: { id, networkId: mac, createdBy: user, draft: rec as object, lock: lock as object } });
      await audit(id, "user", user, "record.created", `${rec.devices.length} devices read from the gateway`);
      return json({ kind: "install", certId: id });
    }

    if (!cert || cert.status !== "sealed") throw new StoreError("This home has no sealed certificate yet.", 409);
    const open = await prisma.birthCertCheckup.findFirst({ where: { certId: cert.id, status: "draft" }, orderBy: { at: "desc" } });
    if (open) {
      const lock = acquire(open.lock, lockId, user, takeOver);
      await prisma.birthCertCheckup.update({ where: { id: open.id }, data: { lock: lock as object } });
      if (takeOver) await audit(cert.id, "user", user, "checkup.taken-over", open.id);
      return json({ kind: "checkup", certId: cert.id, checkupId: open.id });
    }
    const install = (await certView(cert.id)).record;
    const inv = await readInventory(token, mac).catch(() => null);
    const today = new Map((inv?.devices ?? []).map((d) => [d.id, d]));
    const copy = (fs: Floor[]) => fs.map((f) => ({ ...JSON.parse(JSON.stringify(f)) as Floor, tracePhotoId: undefined }));
    const ck: CheckupRecord = {
      id: newId(), certId: cert.id, networkId: mac, revision: install.revision, by: user, startedAt: new Date().toISOString(),
      targetMbps: install.targetMbps, floors: copy(install.floors), installFloors: copy(install.floors), site: install.site,
      placement: {}, line: inv?.line ?? null, phoneMac: undefined, points: [], note: "",
      devices: install.devices.map((d) => {
        const t = today.get(d.id);
        return t ? { ...d, online: t.online, backhaul: t.backhaul ?? d.backhaul } : { ...d, online: inv ? false : d.online };
      }),
    };
    const lock = acquire(null, lockId, user, false);
    await prisma.birthCertCheckup.create({ data: { id: ck.id, certId: cert.id, revision: install.revision, by: user, draft: ck as object, lock: lock as object } });
    await audit(cert.id, "user", user, "checkup.started", `against revision ${install.revision}`);
    return json({ kind: "checkup", certId: cert.id, checkupId: ck.id });
  } catch (e) { return routeError(e, "start"); }
}
