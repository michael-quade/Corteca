import type { NextRequest } from "next/server";
import { audit } from "@/web/lib/birthcert/access";
import { json, routeError } from "@/web/lib/birthcert/http";
import { summarise } from "@/web/lib/birthcert/summary";
import { loadWork, saveWork, workFrom } from "@/web/lib/birthcert/work";

// DELETE: remove a walk-test point (to retest a spot).
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ pointId: string }> }) {
  const { pointId } = await params;
  try {
    const w = await workFrom(req);
    const rec = await loadWork(w);
    const p = rec.points.find((q) => q.id === pointId);
    if (!p) return json({ error: "No such point." }, 404);
    rec.points = rec.points.filter((q) => q.id !== pointId);
    await saveWork(w, rec);
    await audit(w.certId, "user", w.user, "point.removed", `${p.room} #${p.n}`);
    return json({ record: rec, summary: summarise(rec) });
  } catch (e) { return routeError(e, "point delete"); }
}
