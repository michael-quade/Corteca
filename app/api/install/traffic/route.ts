import type { NextRequest } from "next/server";
import { routeError } from "@/web/lib/birthcert/http";
import { workFrom } from "@/web/lib/birthcert/work";

// GET ?seconds=: a paced stream of filler bytes the phone downloads during a test point. It isn't a
// speed test (this server is on the internet, not in the home): it keeps the phone's WiFi link busy
// so the gateway reports the link rate in use rather than an idle frame's (1 Mbps on demo2).
// ~2 Mbps, so a whole walk test costs a few tens of MB.
export const maxDuration = 45;

const RATE_BPS = 2_000_000 / 8;
const CHUNK = 16 * 1024;
const filler = new Uint8Array(CHUNK).map((_, i) => (i * 2654435761) >>> 24);

export async function GET(req: NextRequest) {
  try { await workFrom(req, false); } catch (e) { return routeError(e, "traffic"); }
  const seconds = Math.min(40, Math.max(1, Number(req.nextUrl.searchParams.get("seconds")) || 15));
  const start = Date.now();
  let sent = 0;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const elapsed = (Date.now() - start) / 1000;
      if (elapsed >= seconds || req.signal.aborted) { controller.close(); return; }
      const ahead = sent / RATE_BPS - elapsed;
      if (ahead > 0) await new Promise((r) => setTimeout(r, ahead * 1000));
      controller.enqueue(filler);
      sent += CHUNK;
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store", "Content-Encoding": "identity" } });
}
