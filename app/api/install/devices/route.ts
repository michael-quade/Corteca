import type { NextRequest } from "next/server";
import { audit } from "@/web/lib/birthcert/access";
import { inventoryDevices, readInventory } from "@/web/lib/birthcert/gatewayRead";
import { json, routeError } from "@/web/lib/birthcert/http";
import { StoreError } from "@/web/lib/birthcert/store";
import { summarise } from "@/web/lib/birthcert/summary";
import { loadWork, saveWork, workFrom } from "@/web/lib/birthcert/work";

// POST: re-read the gateway and its Beacons (e.g. after adding one), keeping rooms and manual items.
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const w = await workFrom(req);
    if (w.kind !== "cert") throw new StoreError("Not during a check-up.", 409);
    const rec = await loadWork(w);
    const inv = await readInventory(w.token, w.networkId);
    const rooms = new Map(rec.devices.map((d) => [d.id, d.room]));
    const fresh = inventoryDevices(inv, w.networkId).map((d) => ({ ...d, room: rooms.get(d.id) ?? d.room }));
    rec.gateway = inv.gateway;
    rec.line = inv.line ?? undefined;
    rec.devices = [...fresh, ...rec.devices.filter((d) => d.manual)];
    await saveWork(w, rec);
    await audit(w.certId, "user", w.user, "devices.refreshed", `${fresh.length} devices`);
    return json({ record: rec, summary: summarise(rec) });
  } catch (e) { return routeError(e, "devices"); }
}
