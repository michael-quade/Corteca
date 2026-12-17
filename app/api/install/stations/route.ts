import type { NextRequest } from "next/server";
import { cortecaFetch } from "@/web/lib/corteca/cortecaFetch";
import { listStations, normMac } from "@/web/lib/birthcert/gatewayRead";
import { json, routeError } from "@/web/lib/birthcert/http";
import { loadWork, workFrom } from "@/web/lib/birthcert/work";

// GET: WiFi clients on the home network now, for "which phone are you testing with?". The gateway's
// Data Elements give AP / band / signal; Corteca's REST client list adds names and first-seen time,
// so the phone that just joined sorts first.
export const maxDuration = 30;

interface RestMember { id?: string; alias?: string; hostname?: string; connected?: boolean; first_seen?: string; last_connected?: string }

export async function GET(req: NextRequest) {
  try {
    const s = await workFrom(req, false);
    const token = s.token;
    const rec = await loadWork(s);
    const apMacs = rec.devices.filter((d) => d.kind === "gateway" || d.kind === "beacon").map((d) => d.id);
    const [stations, members] = await Promise.all([
      listStations(token, s.networkId, apMacs),
      (async () => {
        const base = process.env.CORTECA_API_BASE_URL;
        // GET without a body: no Content-Type.
        const r = await cortecaFetch(`${base}/home-hub/networks/${s.networkId}/members`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } }).catch(() => null);
        const body = r?.ok ? await r.json().catch(() => null) : null;
        const list: RestMember[] = Array.isArray(body) ? body : Array.isArray(body?.members) ? body.members : [];
        return new Map(list.filter((m) => m.id).map((m) => [normMac(m.id!), m]));
      })(),
    ]);
    const label = (mac: string) => rec.devices.find((d) => d.id === mac)?.label ?? mac;
    const rows = stations.map((st) => {
      const m = members.get(st.mac);
      return { ...st, apLabel: label(st.apMac), name: m?.alias || m?.hostname || "", since: m?.last_connected ?? m?.first_seen ?? null };
    }).sort((a, b) => (Date.parse(b.since ?? "") || 0) - (Date.parse(a.since ?? "") || 0));
    return json({ stations: rows });
  } catch (e) { return routeError(e, "stations"); }
}
