import { parseGetResp, resolveUspEndpointId, uspPost } from "@/web/lib/corteca/usp";
import { parseRadio } from "@/web/lib/wifiRadios";
import type { DeviceRec, LineRec, PhoneSample } from "./types";
import type { TodayDevice } from "./checkup";

// Server: the gateway reads behind the installation certificate, one USP GET each (search paths,
// falling back to whole subtrees when a gateway rejects them). Units checked on demo2 2026-12-16
// (60-98-49-FF-A4-A0, Beacon 19.1 gateway) — see scoring.md:
//   STA / Backhaul SignalStrength = RCPI → dBm = v/2 − 110
//   LastDataDownlinkRate = kbps;  EstMACDataRateDownlink = Mbps (= LastDataDownlinkRate / 1000)
//   STA TimeStamp = the gateway's collection time, refreshed about every 5 s
//   OpticalSignalLevel = thousandths of a dBm (TR-181; not yet seen on an ONT gateway)
// X_ALU-COM_BackhaulQuality is not in that gateway's schema, so it isn't read.

const DE = "Device.WiFi.DataElements.Network.Device.";
const BH = "MultiAPDevice.Backhaul.";
const STA_P = ["MACAddress", "SignalStrength", "EstMACDataRateDownlink", "LastDataDownlinkRate", "X_ALU-COM_EWMA_SignalStrength", "TimeStamp"];

export const rcpiDbm = (v: string | undefined) => {
  const n = Number(v);
  return v != null && v !== "" && Number.isFinite(n) && n > 0 && n <= 220 ? Math.round(n / 2 - 110) : undefined;
};
const num = (v: string | undefined) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : undefined);
export const normMac = (m: string) => m.trim().toUpperCase().replace(/[:\s]/g, "-");
const macSuffix = (m: string) => normMac(m).split("-").slice(-2).join("-");

export class GatewayReadError extends Error {}

async function uspGet(token: string, gatewayMac: string, paths: string[], fallback: string[] = []): Promise<Record<string, string>> {
  const base = process.env.CORTECA_API_BASE_URL;
  if (!base) throw new GatewayReadError("Corteca API not configured");
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const endpoint = await resolveUspEndpointId(gatewayMac, base, headers);
  const get = (p: string[]) => uspPost(base, endpoint, gatewayMac, headers, {
    header: { msgId: `birthcert-${Date.now()}`, msgType: "GET" }, body: { request: { get: { param_paths: p } } },
  });
  let res = await get(paths);
  let flat = res.ok ? parseGetResp((res.json as Record<string, unknown>)?.body) : {};
  if (fallback.length && Object.keys(flat).length === 0) {
    res = await get(fallback);
    flat = res.ok ? parseGetResp((res.json as Record<string, unknown>)?.body) : {};
  }
  if (!res.ok) throw new GatewayReadError(`The gateway didn't answer over USP (HTTP ${res.status}).`);
  return flat;
}

/** Group "…Device.{d}.<rest>" values per device index. */
function byDevice(flat: Record<string, string>) {
  const out = new Map<string, Record<string, string>>();
  for (const [k, v] of Object.entries(flat)) {
    const m = k.startsWith(DE) ? k.slice(DE.length).match(/^(\d+)\.(.+)$/) : null;
    if (m) out.set(m[1], { ...(out.get(m[1]) ?? {}), [m[2]]: v });
  }
  return out;
}

export interface Inventory {
  gateway: { model: string; serial: string; firmware: string };
  devices: (TodayDevice & { serial: string })[];
  line: LineRec | null;
  /** User-given nicknames by MAC (the gateway's device map, as the Corteca console shows them). */
  names: Record<string, string>;
}

const MAP = "Device.X_ALU-COM_LAN_DEVICE_MAP.DeviceMap.";

/** Nicknames (HostAlias) from the gateway's device map; {} if it can't be read. */
async function readNicknames(token: string, gatewayMac: string): Promise<Record<string, string>> {
  const flat = await uspGet(token, gatewayMac, [`${MAP}*.MACAddress`, `${MAP}*.HostAlias`], [MAP]).catch(() => ({} as Record<string, string>));
  const rows = new Map<string, Record<string, string>>();
  for (const [k, v] of Object.entries(flat)) {
    const m = k.startsWith(MAP) ? k.slice(MAP.length).match(/^(\d+)\.(MACAddress|HostAlias)$/) : null;
    if (m) rows.set(m[1], { ...(rows.get(m[1]) ?? {}), [m[2]]: v });
  }
  const names: Record<string, string> = {};
  for (const r of rows.values()) if (r.MACAddress && r.HostAlias?.trim()) names[normMac(r.MACAddress)] = r.HostAlias.trim().slice(0, 40);
  return names;
}

/** Gateway identity, every mesh AP with its backhaul, and the fiber level (ONT gateways). */
export async function readInventory(token: string, gatewayMac: string): Promise<Inventory> {
  const [flat, names] = await Promise.all([uspGet(token, gatewayMac, [
    "Device.DeviceInfo.ModelName", "Device.DeviceInfo.SerialNumber", "Device.DeviceInfo.SoftwareVersion",
    ...["ID", "SerialNumber", "ManufacturerModel", "X_ALU-COM_Online", `${BH}LinkType`, `${BH}Stats.SignalStrength`, `${BH}Stats.LastDataDownlinkRate`].map((p) => `${DE}*.${p}`),
    "Device.Optical.Interface.*.OpticalSignalLevel",
  ]), readNicknames(token, gatewayMac)]);
  const gwMac = normMac(gatewayMac);
  const devices: Inventory["devices"] = [];
  for (const p of byDevice(flat).values()) {
    if (!p.ID) continue;
    const id = normMac(p.ID);
    const type = p[`${BH}LinkType`];
    const backhaul: DeviceRec["backhaul"] = type === "Wi-Fi" || type === "Ethernet" ? {
      type,
      signalDbm: type === "Wi-Fi" ? rcpiDbm(p[`${BH}Stats.SignalStrength`]) : undefined,
      linkMbps: num(p[`${BH}Stats.LastDataDownlinkRate`]) !== undefined ? Math.round(num(p[`${BH}Stats.LastDataDownlinkRate`])! / 1000) : undefined,
    } : { type: "None" };
    devices.push({ id, model: p.ManufacturerModel ?? "", serial: p.SerialNumber ?? "", online: p["X_ALU-COM_Online"] !== "false", backhaul: id === gwMac ? undefined : backhaul });
  }
  // The gateway first.
  devices.sort((a, b) => Number(b.id === gwMac) - Number(a.id === gwMac));
  const optical = Object.entries(flat).find(([k]) => /^Device\.Optical\.Interface\.\d+\.OpticalSignalLevel$/.test(k));
  const level = num(optical?.[1]);
  return {
    gateway: { model: flat["Device.DeviceInfo.ModelName"] ?? "", serial: flat["Device.DeviceInfo.SerialNumber"] ?? "", firmware: flat["Device.DeviceInfo.SoftwareVersion"] ?? "" },
    devices,
    names,
    line: level !== undefined && level !== 0 ? { type: "fiber", rxPowerDbm: Math.round(level / 100) / 10 } : null,
  };
}

/**
 * Device records for a new certificate from the inventory: the nickname the home gave a device
 * ("Living Room"), else the formal model name with a MAC suffix only for twins.
 */
export function inventoryDevices(inv: Inventory, gatewayMac: string): DeviceRec[] {
  const gw = normMac(gatewayMac);
  const shortModel = (m: string) => m.replace(/^Nokia WiFi\s+/i, "").trim() || "WiFi point";
  const counts = new Map<string, number>();
  for (const d of inv.devices) counts.set(shortModel(d.model), (counts.get(shortModel(d.model)) ?? 0) + 1);
  const recs: DeviceRec[] = inv.devices.map((d) => {
    const m = shortModel(d.model);
    const kind = d.id === gw ? "gateway" : "beacon";
    return {
      id: d.id, kind, model: d.model, serial: d.serial, online: d.online, room: "", backhaul: d.backhaul,
      firmware: d.id === gw ? inv.gateway.firmware : undefined,
      nickname: inv.names[d.id],
      label: inv.names[d.id]
        ? `${inv.names[d.id]}${kind === "gateway" ? " (gateway)" : ""}`
        : `${m}${kind === "gateway" ? " (gateway)" : ""}${(counts.get(m) ?? 0) > 1 && kind !== "gateway" ? ` · ${macSuffix(d.id)}` : ""}`,
    };
  });
  if (inv.line) recs.push({ id: "line", kind: "line", label: "Fiber wall plate", model: "", serial: "", room: "" });
  return recs;
}

export interface StationInfo { mac: string; apMac: string; bssid: string; band: string; channel?: number; signalDbm?: number; mlo?: boolean }

/** Every WiFi station the gateway's Data Elements list now, plus its parsed per-station values. */
async function readStations(token: string, gatewayMac: string): Promise<{ stations: (StationInfo & { raw: Record<string, string> })[]; at: string }> {
  const flat = await uspGet(token, gatewayMac, [
    `${DE}*.ID`, `${DE}*.Radio.*.BSS.*.BSSID`,
    ...STA_P.map((p) => `${DE}*.Radio.*.BSS.*.STA.*.${p}`),
    ...["MACAddress", "BSSID", "SignalStrength", "EstMACDataRateDownlink", "LastDataDownlinkRate"].map((p) => `${DE}*.APMLD.*.STAMLD.*.AffiliatedSTA.*.${p}`),
    `${DE}*.Radio.*.CurrentOperatingClassProfile.*.Class`, `${DE}*.Radio.*.CurrentOperatingClassProfile.*.Channel`,
  ], [DE]);
  const at = new Date().toISOString();
  const radioOfBssid = new Map<string, { apMac: string; band: string; channel?: number }>();
  const stations: (StationInfo & { raw: Record<string, string> })[] = [];
  for (const p of byDevice(flat).values()) {
    if (!p.ID) continue;
    const apMac = normMac(p.ID);
    const radios = new Map<string, Record<string, string>>();
    for (const [k, v] of Object.entries(p)) {
      const m = k.match(/^Radio\.(\d+)\.(.+)$/);
      if (m) radios.set(m[1], { ...(radios.get(m[1]) ?? {}), [m[2]]: v });
    }
    for (const rp of radios.values()) {
      const radio = parseRadio(rp);
      const band = radio?.band ?? "";
      const channel = radio?.channel ?? undefined;
      const stas = new Map<string, Record<string, string>>();
      for (const [k, v] of Object.entries(rp)) {
        const b = k.match(/^BSS\.(\d+)\.BSSID$/);
        if (b) radioOfBssid.set(v.toLowerCase(), { apMac, band, channel });
        const s = k.match(/^BSS\.(\d+)\.STA\.(\d+)\.(.+)$/);
        if (s) stas.set(`${s[1]}.${s[2]}`, { ...(stas.get(`${s[1]}.${s[2]}`) ?? {}), [s[3]]: v, _bssid: rp[`BSS.${s[1]}.BSSID`] ?? "" });
      }
      for (const raw of stas.values()) {
        if (!raw.MACAddress) continue;
        stations.push({ mac: normMac(raw.MACAddress), apMac, bssid: raw._bssid.toLowerCase(), band, channel, signalDbm: rcpiDbm(raw.SignalStrength), raw });
      }
    }
    // MLO stations: only under APMLD.*.STAMLD.*.AffiliatedSTA (one entry per link).
    const links = new Map<string, Record<string, string>>();
    for (const [k, v] of Object.entries(p)) {
      const m = k.match(/^APMLD\.(\d+)\.STAMLD\.(\d+)\.AffiliatedSTA\.(\d+)\.(.+)$/);
      if (m) links.set(`${m[1]}.${m[2]}.${m[3]}`, { ...(links.get(`${m[1]}.${m[2]}.${m[3]}`) ?? {}), [m[4]]: v });
    }
    for (const raw of links.values()) {
      if (!raw.MACAddress) continue;
      const r = radioOfBssid.get((raw.BSSID ?? "").toLowerCase());
      stations.push({ mac: normMac(raw.MACAddress), apMac, bssid: (raw.BSSID ?? "").toLowerCase(), band: r?.band ?? "", channel: r?.channel, signalDbm: rcpiDbm(raw.SignalStrength), mlo: true, raw });
    }
  }
  return { stations, at };
}

/** Stations for the "which phone is yours?" list (backhaul stations of Beacons left out). */
export async function listStations(token: string, gatewayMac: string, apMacs: string[]): Promise<StationInfo[]> {
  const { stations } = await readStations(token, gatewayMac);
  // A Beacon's backhaul station MAC differs from its AP MAC only in the first and last octets
  // (60:98:49:ff:a5:70 → 62:98:49:ff:a5:76), so drop stations whose octets 2–5 match an AP's.
  const tails = new Set(apMacs.map((m) => normMac(m).slice(3, 14)));
  const seen = new Set<string>();
  return stations.filter((s) => {
    if (tails.has(s.mac.slice(3, 14)) || seen.has(s.mac)) return false;
    seen.add(s.mac);
    return true;
  }).map(({ raw: _raw, ...s }) => s);
}

/** One reading of the walk-test phone, or null when the gateway doesn't list it right now. */
export async function readPhone(token: string, gatewayMac: string, phoneMac: string): Promise<PhoneSample | null> {
  const { stations, at } = await readStations(token, gatewayMac);
  const want = normMac(phoneMac);
  const mine = stations.filter((s) => s.mac === want);
  if (!mine.length) return null;
  // MLO: several links — report the fastest one (the one carrying the traffic).
  const best = mine.reduce((a, b) => ((num(b.raw.EstMACDataRateDownlink) ?? 0) > (num(a.raw.EstMACDataRateDownlink) ?? 0) ? b : a));
  const ewma = rcpiDbm(best.raw["X_ALU-COM_EWMA_SignalStrength"]);
  const bands = [...new Set(mine.map((s) => s.band).filter(Boolean))];
  return {
    ts: best.raw.TimeStamp ?? at,
    readAt: at,
    apMac: best.apMac,
    bssid: best.bssid,
    band: bands.join(" + ") || best.band,
    channel: best.channel,
    signalDbm: best.signalDbm ?? -100,
    ewmaSignalDbm: ewma,
    estMbps: num(best.raw.EstMACDataRateDownlink) ?? 0,
    lastDlMbps: Math.round((num(best.raw.LastDataDownlinkRate) ?? 0) / 1000),
    mlo: mine.length > 1 || best.mlo || undefined,
  };
}
