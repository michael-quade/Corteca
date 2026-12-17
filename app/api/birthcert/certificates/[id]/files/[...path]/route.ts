import type { NextRequest } from "next/server";
import { operatorToken, routeError } from "@/web/lib/birthcert/http";
import { serveSealedFile } from "@/web/lib/birthcert/serveFile";

// A sealed file (photo, plan, signature, certificate.json, audit.log) by manifest path (operator).
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string; path: string[] }> }) {
  const t = operatorToken(req);
  if (typeof t !== "string") return t;
  const { id, path } = await params;
  try {
    return await serveSealedFile(id, Number(req.nextUrl.searchParams.get("rev")) || undefined, path.join("/"));
  } catch (e) { return routeError(e, "file"); }
}
