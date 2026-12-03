import { NextRequest, NextResponse } from "next/server";
import { cortecaFetch } from "@/web/lib/corteca/cortecaFetch";
import { getReportCache, hydrateFromDb } from "@/web/lib/corteca/reportCache";
import { readLiveManagement } from "@/web/lib/corteca/liveManagement";
import { deviceMgmt, homeMgmt, type DeviceMgmtInfo, type LiveMgmt, type NetworkMgmtResponse } from "@/web/lib/managementType";

/**
 * How one home network is managed: TR-369 / USP or legacy Home Agent, for the gateway
 * (`deviceId` = Home WiFi ID / root MAC) and every device in the home. Read-only; never
 * generates a deployment report — uses the cached one (memory or DB, up to 7 days old), plus
 * Corteca's live device list; if the gateway is still unlabelled, a USP config snapshot
 * (`Device.LocalAgent.EndpointID`) proves USP.
 */
export const maxDuration = 30;

const REPORT_MAX_AGE = 7 * 86_400_000;
const norm = (m: string) => m.trim().toUpperCase().replace(/:/g, "-");

export async function GET(req: NextRequest, { params }: { params: Promise<{ deviceId: string }> }) {
  const token = req.cookies.get("corteca_token")?.value;
  if (!token) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  const base = process.env.CORTECA_API_BASE_URL;
  if (!base) return NextResponse.json({ error: "API not configured" }, { status: 503 });
  const homeId = norm((await params).deviceId);

  const [live] = await Promise.all([
    readLiveManagement(base, token).catch(() => null as LiveMgmt | null),
    getReportCache() ? null : hydrateFromDb(REPORT_MAX_AGE),
  ]);

  const devices: Record<string, DeviceMgmtInfo> = {};
  for (const r of getReportCache()?.rawRows ?? []) {
    if (norm(r["Home WiFi ID"] ?? "") !== homeId) continue;
    const mac = norm(r["MAC"] ?? "");
    if (!mac) continue;
    const endpointId = (r["USP end point ID"] ?? "").trim() || undefined;
    devices[mac] = { ...deviceMgmt(r, live), endpointId };
  }
  for (const [mac, d] of Object.entries(live ?? {})) {
    if (d.home === homeId && (!devices[mac] || devices[mac].kind === "unknown")) devices[mac] = { kind: d.kind, source: "live" };
  }

  if (!devices[homeId] || devices[homeId].kind === "unknown") {
    try {
      const res = await cortecaFetch(`${base}/device-management/devices/${homeId}/config`,
        { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } }, 10_000);
      if (res.ok) {
        const eid = (await res.json())?.params?.["Device.LocalAgent.EndpointID"];
        if (typeof eid === "string" && eid) devices[homeId] = { kind: "usp", source: "config", endpointId: eid };
      }
    } catch { /* leave unknown */ }
  }

  const gateway = devices[homeId] ?? { kind: "unknown" as const, source: null };
  const home = homeMgmt(Object.values(devices).map((d) => d.kind), gateway.kind);
  return NextResponse.json({ home, gateway, devices } satisfies NetworkMgmtResponse);
}
