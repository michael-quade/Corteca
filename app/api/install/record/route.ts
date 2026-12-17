import type { NextRequest } from "next/server";
import { audit } from "@/web/lib/birthcert/access";
import { inventoryDevices, readInventory } from "@/web/lib/birthcert/gatewayRead";
import { json, routeError } from "@/web/lib/birthcert/http";
import { applyCheckupPatch, applyPatch } from "@/web/lib/birthcert/recordPatch";
import { LIMITS, bytesUsed } from "@/web/lib/birthcert/store";
import { summarise } from "@/web/lib/birthcert/summary";
import { loadWork, saveWork, workFrom } from "@/web/lib/birthcert/work";

// The Birth Cert flow's record (?cert= install or ?checkup= check-up). GET: record + summary;
// PATCH: what that kind of work may change (recordPatch.ts).
export const maxDuration = 30;

export async function GET(req: NextRequest) {
  try {
    const w = await workFrom(req, false);
    const rec = await loadWork(w);
    if (w.kind === "cert") {
      let dirty = false;
      if (!rec.startedAt) { rec.startedAt = new Date().toISOString(); dirty = true; }
      if (!rec.devices.length) {
        const inv = await readInventory(w.token, w.networkId).catch(() => null);
        if (inv) { rec.gateway = inv.gateway; rec.devices = inventoryDevices(inv, w.networkId); if (inv.line) rec.line = inv.line; dirty = true; }
      }
      if (dirty) await saveWork(w, rec);
    }
    return json({
      kind: w.kind, record: rec, summary: summarise(rec),
      storage: w.kind === "cert" ? { used: await bytesUsed(w.certId), limit: LIMITS.certBytes } : null,
    });
  } catch (e) { return routeError(e, "record"); }
}

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return json({ error: "Bad request" }, 400);
  try {
    const w = await workFrom(req);
    const rec = await loadWork(w);
    const changed = w.kind === "checkup" ? applyCheckupPatch(rec, body as Record<string, unknown>) : applyPatch(rec, body as Record<string, unknown>);
    await saveWork(w, rec);
    // Floor / pin edits come on every drag: don't flood the audit log with them.
    const logged = changed.filter((c) => c !== "floors" && c !== "pins");
    if (logged.length) await audit(w.certId, "user", w.user, w.kind === "checkup" ? "checkup.updated" : "record.updated", logged.join(", "));
    return json({ record: rec, summary: summarise(rec) });
  } catch (e) { return routeError(e, "patch"); }
}
