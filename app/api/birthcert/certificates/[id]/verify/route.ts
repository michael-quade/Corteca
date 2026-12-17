import type { NextRequest } from "next/server";
import { json, operatorToken, routeError } from "@/web/lib/birthcert/http";
import { certView } from "@/web/lib/birthcert/view";

// GET ?rev=&seal=: re-hashes every file of a sealed revision against its manifest.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const t = operatorToken(req);
  if (typeof t !== "string") return t;
  const { id } = await params;
  const sp = req.nextUrl.searchParams;
  try {
    const v = await certView(id, Number(sp.get("rev")) || undefined, sp.get("seal") ?? undefined);
    return json({ verification: v.verification });
  } catch (e) { return routeError(e, "verify"); }
}
