import { NextRequest, NextResponse } from "next/server";
import { getReportCache, hydrateFromDb } from "@/web/lib/corteca/reportCache";
import { readLiveDevices, type LiveDevices } from "@/web/lib/corteca/liveManagement";
import { getSwMatrix, matchFirmware, deriveRelease, type SwMatrix } from "@/web/lib/swMatrix";
import type { DeviceSoftware, NetworkSoftwareResponse } from "@/web/lib/networkSoftware";

/**
 * Firmware load and SW release of every device in a home (`deviceId` = Home WiFi ID / root MAC).
 * Load: Corteca's live device list (online devices), else the cached deployment report (≤ 7 days,
 * never generated here). Release: the Beacon SW release matrix. Read-only.
 */
export const maxDuration = 30;

const REPORT_MAX_AGE = 7 * 86_400_000;
const norm = (m: string) => m.trim().toUpperCase().replace(/:/g, "-");

function describe(load: string, version: string, source: DeviceSoftware["source"], matrix: SwMatrix | null): DeviceSoftware {
  const hit = matrix ? matchFirmware(load, matrix) : null;
  return {
    load, version, source,
    release: hit?.releaseName ?? null,
    matrixModel: hit?.beaconModel ?? null,
    derivedRelease: hit ? null : deriveRelease(version),
  };
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ deviceId: string }> }) {
  const token = req.cookies.get("corteca_token")?.value;
  if (!token) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  const base = process.env.CORTECA_API_BASE_URL;
  if (!base) return NextResponse.json({ error: "API not configured" }, { status: 503 });
  const homeId = norm((await params).deviceId);

  const [live, matrix] = await Promise.all([
    readLiveDevices(base, token).catch(() => null as LiveDevices | null),
    getSwMatrix().catch(() => null),
    getReportCache() ? null : hydrateFromDb(REPORT_MAX_AGE),
  ]);

  const devices: NetworkSoftwareResponse["devices"] = {};
  for (const r of getReportCache()?.rawRows ?? []) {
    if (norm(r["Home WiFi ID"] ?? "") !== homeId) continue;
    const mac = norm(r["MAC"] ?? "");
    const load = (r["Firmware version"] ?? "").trim();
    if (mac && load) devices[mac] = describe(load, (r["Release Version"] ?? "").trim(), "report", matrix);
  }
  for (const [mac, d] of Object.entries(live ?? {})) {
    if ((d.home === homeId || mac === homeId) && d.load) devices[mac] = describe(d.load, d.version, "live", matrix);
  }
  return NextResponse.json({ devices } satisfies NetworkSoftwareResponse);
}
