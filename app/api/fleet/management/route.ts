import { NextRequest, NextResponse } from "next/server";
import { ensureDeploymentReport } from "@/web/lib/corteca/deploymentReport";
import { getReportCache } from "@/web/lib/corteca/reportCache";
import { readLiveManagement } from "@/web/lib/corteca/liveManagement";
import { summariseManagement } from "@/web/lib/fleet/management";

/**
 * How devices are managed (TR-369 / USP or legacy Home Agent). Read-only.
 * - `?view=live`: `{ live }` — Corteca's online device list by MAC (Network Map adds it to the report it already has).
 * - otherwise: the Fleet Metrics summary from the cached deployment report + the live list.
 * `?refresh=1` re-reads the live list (the report keeps its own 8 h cache).
 */
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const token = req.cookies.get("corteca_token")?.value;
  if (!token) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  const base = process.env.CORTECA_API_BASE_URL;
  if (!base) return NextResponse.json({ error: "API not configured" }, { status: 503 });

  const force = req.nextUrl.searchParams.get("refresh") === "1";
  const warnings: string[] = [];
  const livePromise = readLiveManagement(base, token, force).catch((e) => {
    warnings.push(`Live device list: ${e instanceof Error ? e.message : String(e)}`);
    return null;
  });

  if (req.nextUrl.searchParams.get("view") === "live") {
    const live = await livePromise;
    if (!live) return NextResponse.json({ error: warnings.join(" · ") }, { status: 502 });
    return NextResponse.json({ live });
  }

  const headers = { Authorization: `Bearer ${token}`, Accept: "application/json", "Content-Type": "application/json" };
  const [report, live] = await Promise.all([ensureDeploymentReport(base, headers), livePromise]);
  const cache = getReportCache();
  if (!report.ok || !cache) {
    return NextResponse.json({ error: report.ok ? "Deployment report unavailable" : report.error }, { status: 502 });
  }
  return NextResponse.json(summariseManagement(cache.rawRows, live, cache.cachedAt, warnings));
}
