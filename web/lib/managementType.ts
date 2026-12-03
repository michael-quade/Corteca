// How Corteca manages a device / home network: TR-369 (USP) or the legacy Home Agent.
// Client + server safe.
//
// Sources (checked on demo2, 2026-12-03):
// - Deployment report "Management Type": "tr369" / "HomeAgent" — but blank on ~60% of rows.
// - Report "USP end point ID" ("os::<OUI>-<serial>"): only USP devices have one.
// - `/device-management/devices` (online devices only): `management_type`, `endpoint_id`, and
//   `agent_version` ("beacon_1.0.0", "NWF_QCA_0.0.2") — set only on Home Agent devices, including
//   the online ones the report leaves blank.
// TR-069 never appears: Corteca doesn't manage over CWMP, and USP gateways have no
// Device.ManagementServer object, so a TR-069-only device isn't in Corteca at all.

export type MgmtKind = "usp" | "homeAgent" | "unknown";

export const MGMT_KINDS: MgmtKind[] = ["usp", "homeAgent", "unknown"];

export const MGMT_META: Record<MgmtKind, { label: string; short: string; hint: string }> = {
  usp: {
    label: "TR-369 / USP",
    short: "USP",
    hint: "Managed over TR-369 (USP): the device has a USP endpoint and Corteca talks to it over MQTT",
  },
  homeAgent: {
    label: "Legacy Home Agent",
    short: "Home Agent",
    hint: "Managed by Nokia's legacy Home Agent (no USP endpoint, no TR-181 data model access)",
  },
  unknown: {
    label: "Not reported",
    short: "Not reported",
    hint: "Corteca doesn't say: the report leaves Management Type blank and the device isn't online for the live list to tell",
  },
};

/** Categorical slots 7 (violet) and 4 (yellow) — validated pair (CVD ΔE 37.9); the yellow is under 3:1, so always labelled. */
export const MGMT_COLOR: Record<MgmtKind, string> = {
  usp: "#6250d6",
  homeAgent: "#eda100",
  unknown: "#d4d4d4",
};

/** What Corteca's live device list says about one device. */
export interface LiveMgmtDevice {
  kind: Exclude<MgmtKind, "unknown">;
  home: string;
}

export type LiveMgmt = Record<string, LiveMgmtDevice>;

export type MgmtSource = "report" | "endpoint" | "live" | "home";

const normMac = (m: string) => m.trim().toUpperCase().replace(/:/g, "-");

/** One entry of `/device-management/devices` → its kind, or null when it says nothing. */
export function liveKind(d: Record<string, unknown>): LiveMgmtDevice["kind"] | null {
  const mt = String(d.management_type ?? "").toLowerCase();
  if (mt === "tr369" || mt === "usp") return "usp";
  if (mt === "homeagent") return "homeAgent";
  if (typeof d.endpoint_id === "string" && d.endpoint_id.trim()) return "usp";
  if (typeof d.agent_version === "string" && d.agent_version.trim()) return "homeAgent";
  return null;
}

/** One deployment-report row: report label → USP endpoint → live list. */
export function deviceMgmt(row: Record<string, string>, live?: LiveMgmt | null): { kind: MgmtKind; source: MgmtSource | null } {
  const mt = (row["Management Type"] ?? "").trim().toLowerCase();
  if (mt === "tr369" || mt === "usp") return { kind: "usp", source: "report" };
  if (mt === "homeagent") return { kind: "homeAgent", source: "report" };
  if ((row["USP end point ID"] ?? row["USP Endpoint ID"] ?? "").trim()) return { kind: "usp", source: "endpoint" };
  const l = live?.[normMac(row["MAC"] ?? "")];
  if (l) return { kind: l.kind, source: "live" };
  return { kind: "unknown", source: null };
}

export interface HomeMgmt {
  kind: MgmtKind;
  /** Devices in the home reported with different kinds (e.g. a Home Agent gateway with a USP Beacon). */
  mixed: boolean;
  /** Where the home's kind came from: its gateway, or its other devices (no gateway row / gateway unlabelled). */
  from: "gateway" | "devices" | null;
}

/**
 * A home is managed the way its gateway is. Without a label on the gateway, the other devices
 * decide when they agree. (4 homes on demo2 mix a Home Agent gateway with USP Beacons.)
 */
export function homeMgmt(kinds: MgmtKind[], gatewayKind: MgmtKind | null): HomeMgmt {
  const known = new Set(kinds.filter((k) => k !== "unknown"));
  const mixed = known.size > 1;
  if (gatewayKind && gatewayKind !== "unknown") return { kind: gatewayKind, mixed, from: "gateway" };
  if (known.size === 1) return { kind: [...known][0], mixed, from: "devices" };
  return { kind: "unknown", mixed, from: null };
}

/** `/api/network/[mac]/management`: one device's kind and how it was found ("config" = its USP config snapshot). */
export interface DeviceMgmtInfo { kind: MgmtKind; source: MgmtSource | "config" | null; endpointId?: string }

export interface NetworkMgmtResponse {
  home: HomeMgmt;
  gateway: DeviceMgmtInfo;
  /** Every device Corteca lists in the home, by MAC (AA-BB-…). */
  devices: Record<string, DeviceMgmtInfo>;
}

export const MGMT_SOURCE_TEXT: Record<NonNullable<DeviceMgmtInfo["source"]>, string> = {
  report: "deployment report",
  endpoint: "has a USP endpoint ID",
  live: "Corteca's device list",
  home: "from its home",
  config: "USP config snapshot",
};
