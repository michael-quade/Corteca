import type { NextRequest } from "next/server";
import { audit, checkSample, newId } from "@/web/lib/birthcert/access";
import { json, routeError } from "@/web/lib/birthcert/http";
import { buildPoint, pointProblem } from "@/web/lib/birthcert/points";
import { summarise } from "@/web/lib/birthcert/summary";
import type { PhoneSample } from "@/web/lib/birthcert/types";
import { loadWork, saveWork, workFrom } from "@/web/lib/birthcert/work";

// POST { floorId, x, y, samples: [{ sample, sig }] }: saves a walk-test point from readings the
// server signed (sample route). Needs 3 distinct gateway refreshes on one AP (points.ts).

const PROBLEM: Record<string, string> = {
  "outside-room": "Tap inside a room on the plan.",
  "few-samples": "Not enough fresh readings from the gateway yet. Test again.",
  roamed: "The phone moved to another access point during the test. Hold still and test again.",
};

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({})) as { floorId?: string; x?: number; y?: number; samples?: { sample: PhoneSample; sig: string }[] };
  const { floorId = "", x = NaN, y = NaN } = body;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Array.isArray(body.samples)) return json({ error: "Bad request" }, 400);
  try {
    const w = await workFrom(req);
    const signedFor = w.checkupId ?? w.certId;
    if (!body.samples.every((q) => q && checkSample(signedFor, q.sample, q.sig))) return json({ error: "These readings weren't taken for this home. Test again." }, 400);
    const rec = await loadWork(w);
    const samples = body.samples.map((q) => q.sample).slice(0, 20);
    const problem = pointProblem(rec, floorId, x, y, samples);
    if (problem) return json({ error: PROBLEM[problem], problem }, 422);
    const p = buildPoint(rec, newId(6), floorId, Math.round(x * 4) / 4, Math.round(y * 4) / 4, samples);
    rec.points.push(p);
    await saveWork(w, rec);
    await audit(w.certId, "user", w.user, w.kind === "checkup" ? "checkup.point" : "point.saved", `${p.room} #${p.n}: ${p.linkMbps} Mbps link, ${p.signalDbm} dBm, ${p.band} via ${p.apLabel}`);
    return json({ record: rec, summary: summarise(rec), point: p });
  } catch (e) { return routeError(e, "point"); }
}
