import type { NextRequest } from "next/server";
import { signSample } from "@/web/lib/birthcert/access";
import { readPhone } from "@/web/lib/birthcert/gatewayRead";
import { json, routeError } from "@/web/lib/birthcert/http";
import { loadWork, workFrom } from "@/web/lib/birthcert/work";

// POST: one gateway reading of the walk-test phone (one USP GET, the user's token). Signed for this
// install or check-up, so a point can only use readings the server took for it.
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const w = await workFrom(req);
    const rec = await loadWork(w);
    if (!rec.phoneMac) return json({ error: "Pick the phone you're testing with first." }, 409);
    const sample = await readPhone(w.token, w.networkId, rec.phoneMac);
    if (!sample) return json({ error: "The gateway doesn't list this phone right now. Check it's on the home WiFi.", notFound: true }, 404);
    return json({ sample, sig: signSample(w.checkupId ?? w.certId, sample) });
  } catch (e) { return routeError(e, "sample"); }
}
