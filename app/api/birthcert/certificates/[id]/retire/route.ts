import type { NextRequest } from "next/server";
import { json, operatorToken, routeError } from "@/web/lib/birthcert/http";
import { operatorName } from "@/web/lib/birthcert/access";
import { retireCert } from "@/web/lib/birthcert/manage";

// POST { reason }: retires a sealed certificate so the home can get a new one. The sealed record
// stays readable and verifiable; who, when and why are kept (manage.ts).

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const t = operatorToken(req);
  if (typeof t !== "string") return t;
  const { id } = await params;
  const body = await req.json().catch(() => ({})) as { reason?: unknown };
  try {
    const retired = await retireCert(id, typeof body.reason === "string" ? body.reason : "", operatorName(req));
    return json({ retired });
  } catch (e) { return routeError(e, "retire"); }
}
