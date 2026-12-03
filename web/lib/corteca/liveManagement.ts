// Server: management type of every online device from Corteca's `/device-management/devices`
// (online devices only, ~700 on demo2 in 4 pages of 200). Kept 10 min per server instance.

import { readAllPages } from "@/web/lib/fleet/cortecaRead";
import { liveKind, type LiveMgmt } from "@/web/lib/managementType";

const TTL = 10 * 60_000;

type Entry = { data: LiveMgmt; at: number; base: string };
const g = globalThis as unknown as { __liveMgmt?: Entry; __liveMgmtInflight?: Promise<LiveMgmt> };

export async function readLiveManagement(base: string, token: string, force = false): Promise<LiveMgmt> {
  const c = g.__liveMgmt;
  if (!force && c && c.base === base && Date.now() - c.at < TTL) return c.data;
  if (g.__liveMgmtInflight) return g.__liveMgmtInflight;
  g.__liveMgmtInflight = (async () => {
    const { items } = await readAllPages<Record<string, unknown>>(base, token, "/device-management/devices", 200, 50);
    const data: LiveMgmt = {};
    for (const d of items) {
      const mac = typeof d.device_id === "string" ? d.device_id.toUpperCase() : "";
      const kind = liveKind(d);
      if (!mac || !kind) continue;
      data[mac] = { kind, home: typeof d.home_wifi_id === "string" ? d.home_wifi_id.toUpperCase() : "" };
    }
    g.__liveMgmt = { data, at: Date.now(), base };
    return data;
  })();
  try { return await g.__liveMgmtInflight; } finally { g.__liveMgmtInflight = undefined; }
}
