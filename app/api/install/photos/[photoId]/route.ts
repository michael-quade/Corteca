import { NextResponse, type NextRequest } from "next/server";
import { audit } from "@/web/lib/birthcert/access";
import { json, routeError } from "@/web/lib/birthcert/http";
import { dropUnsealedFile, readFile } from "@/web/lib/birthcert/store";
import { loadWork, saveWork, workFrom } from "@/web/lib/birthcert/work";
import { summarise } from "@/web/lib/birthcert/summary";

// A draft photo (?cert=): GET its bytes, DELETE it.

export async function GET(req: NextRequest, { params }: { params: Promise<{ photoId: string }> }) {
  const s = await workFrom(req, false).catch(() => null);
  if (!s || s.kind !== "cert") return new NextResponse("Not found", { status: 404 });
  const { photoId } = await params;
  const f = await readFile(s.certId, photoId);
  if (!f?.data || f.kind !== "photo") return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(f.data), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ photoId: string }> }) {
  const { photoId } = await params;
  try {
    const s = await workFrom(req);
    const rec = await loadWork(s);
    if (!rec.photos.some((p) => p.id === photoId)) return json({ error: "No such photo." }, 404);
    rec.photos = rec.photos.filter((p) => p.id !== photoId);
    rec.floors = rec.floors.map((f) => (f.tracePhotoId === photoId ? { ...f, tracePhotoId: undefined } : f));
    await saveWork(s, rec);
    await dropUnsealedFile(s.certId, photoId);
    await audit(s.certId, "user", s.user, "photo.removed", photoId);
    return json({ record: rec, summary: summarise(rec) });
  } catch (e) { return routeError(e, "photo delete"); }
}
