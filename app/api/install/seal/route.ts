import type { NextRequest } from "next/server";
import { json, routeError } from "@/web/lib/birthcert/http";
import { sealDraft } from "@/web/lib/birthcert/sealRecord";
import { StoreError } from "@/web/lib/birthcert/store";
import { workFrom } from "@/web/lib/birthcert/work";

// POST { acks, customerName, signature, note? }: seals the install into an immutable revision
// (releases the lock; later visits to this home offer a check-up).
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({})) as { acks?: unknown; customerName?: unknown; signature?: unknown; note?: unknown };
  if (!Array.isArray(body.acks) || typeof body.signature !== "string") return json({ error: "Bad request" }, 400);
  try {
    const w = await workFrom(req);
    if (w.kind !== "cert") throw new StoreError("A check-up isn't sealed.", 409);
    const manifest = await sealDraft(w.certId, {
      acks: body.acks.map(Boolean),
      customerName: typeof body.customerName === "string" ? body.customerName.trim() : "",
      signature: body.signature,
      note: typeof body.note === "string" ? body.note : undefined,
    }, w.user);
    return json({ manifest });
  } catch (e) { return routeError(e, "seal"); }
}
