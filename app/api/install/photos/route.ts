import type { NextRequest } from "next/server";
import { audit } from "@/web/lib/birthcert/access";
import { json, routeError } from "@/web/lib/birthcert/http";
import { LIMITS, StoreError, addFile, dropUnsealedFile } from "@/web/lib/birthcert/store";
import { loadWork, saveWork, workFrom } from "@/web/lib/birthcert/work";
import { summarise } from "@/web/lib/birthcert/summary";
import { SHOTS } from "@/web/lib/birthcert/types";

// POST ?device=&shot= with a JPEG body (shrunk in the browser to ~150 KB): adds a photo to the
// draft, replacing an earlier one of the same shot. shot=trace with a floor id: a plan to trace over.

export async function POST(req: NextRequest) {
  const device = req.nextUrl.searchParams.get("device") ?? "";
  const shot = req.nextUrl.searchParams.get("shot") ?? "";
  try {
    const buf = Buffer.from(await req.arrayBuffer());
    if (buf.length > LIMITS.photoBytes) return json({ error: "That photo is too large. Try again." }, 413);
    if (buf.length < 500 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) return json({ error: "Photos must be JPEG." }, 400);
    const s = await workFrom(req);
    if (s.kind !== "cert") throw new StoreError("Not during a check-up.", 409);
    const rec = await loadWork(s);
    const dev = rec.devices.find((d) => d.id === device);
    const floor = rec.floors.find((f) => f.id === device);
    const ok = shot === "trace" ? !!floor : !!dev && (SHOTS[dev.kind] ?? []).includes(shot);
    if (!ok) return json({ error: "Unknown device or shot." }, 400);
    const old = rec.photos.filter((p) => p.deviceId === device && p.shot === shot);
    if (rec.photos.length - old.length >= LIMITS.photos) return json({ error: `At most ${LIMITS.photos} photos per certificate.` }, 413);
    const f = await addFile(s.certId, "photo", "image/jpeg", buf);
    rec.photos = [...rec.photos.filter((p) => !old.includes(p)), { id: f.id, deviceId: device, shot, sha256: f.sha256, bytes: f.size, takenAt: new Date().toISOString() }];
    if (floor) rec.floors = rec.floors.map((q) => (q.id === floor.id ? { ...q, tracePhotoId: f.id } : q));
    await saveWork(s, rec);
    for (const p of old) await dropUnsealedFile(s.certId, p.id);
    await audit(s.certId, "user", s.user, "photo.added", `${dev?.label ?? "floor plan"} · ${shot} · ${Math.round(f.size / 1024)} KB`);
    return json({ record: rec, summary: summarise(rec), photoId: f.id });
  } catch (e) { return routeError(e, "photo"); }
}

