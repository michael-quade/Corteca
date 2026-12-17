import { NextResponse, type NextRequest } from "next/server";
import { GatewayReadError } from "./gatewayRead";
import { StoreError } from "./store";

// Server: shared bits of the certificate API routes.

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export function routeError(e: unknown, where: string) {
  if (e instanceof StoreError) return json({ error: e.message, ...e.extra }, e.status);
  if (e instanceof GatewayReadError) return json({ error: e.message }, 502);
  // Prisma: table not created yet (prisma/sql/2026-12-16-birthcert.sql not run).
  if (e && typeof e === "object" && (e as { code?: string }).code === "P2021") {
    return json({ error: "The certificate tables don't exist in the database yet." }, 503);
  }
  console.error(`[birthcert] ${where}:`, e);
  return json({ error: "Something went wrong." }, 500);
}

/** The signed-in dashboard user's Corteca token, or a 401 response. */
export function operatorToken(req: NextRequest): string | NextResponse {
  const token = req.cookies.get("corteca_token")?.value;
  return token || json({ error: "Not authenticated" }, 401);
}
