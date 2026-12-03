// Server: Corteca's `/device-management/devices` (online devices only, ~700 on demo2 in 4 pages
// of 200): each device's management type, home, firmware load (`version`, "3TN00628MJNI01") and
// marketing version (`firmware_version`, "1.2601.601"). Kept 10 min per server instance.

import { readAllPages } from "@/web/lib/fleet/cortecaRead";
import { liveKind, type LiveMgmt, type LiveMgmtDevice } from "@/web/lib/managementType";

const TTL = 10 * 60_000;

export interface LiveDevice {
  kind: LiveMgmtDevice["kind"] | null;
  home: string;
  /** Firmware load / build, e.g. "3TN00628MJNI01" — what the SW matrix lists. */
  load: string;
  /** Marketing version, e.g. "1.2601.601" — what MCP reports as firmware. */
  version: string;
}

export type LiveDevices = Record<string, LiveDevice>;

type Entry = { data: LiveDevices; at: number; base: string };
const g = globalThis as unknown as { __liveDevices?: Entry; __liveDevicesInflight?: Promise<LiveDevices> };

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export async function readLiveDevices(base: string, token: string, force = false): Promise<LiveDevices> {
  const c = g.__liveDevices;
  if (!force && c && c.base === base && Date.now() - c.at < TTL) return c.data;
  if (g.__liveDevicesInflight) return g.__liveDevicesInflight;
  g.__liveDevicesInflight = (async () => {
    const { items } = await readAllPages<Record<string, unknown>>(base, token, "/device-management/devices", 200, 50);
    const data: LiveDevices = {};
    for (const d of items) {
      const mac = str(d.device_id).toUpperCase();
      if (!mac) continue;
      data[mac] = { kind: liveKind(d), home: str(d.home_wifi_id).toUpperCase(), load: str(d.version), version: str(d.firmware_version) };
    }
    g.__liveDevices = { data, at: Date.now(), base };
    return data;
  })();
  try { return await g.__liveDevicesInflight; } finally { g.__liveDevicesInflight = undefined; }
}

/** Management type only, for devices whose type the list states. */
export async function readLiveManagement(base: string, token: string, force = false): Promise<LiveMgmt> {
  const all = await readLiveDevices(base, token, force);
  const out: LiveMgmt = {};
  for (const [mac, d] of Object.entries(all)) if (d.kind) out[mac] = { kind: d.kind, home: d.home };
  return out;
}
