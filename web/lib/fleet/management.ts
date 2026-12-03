/**
 * Fleet Metrics → Inventory "Management": how homes and WiFi points are managed — TR-369 / USP or
 * the legacy Home Agent — from the deployment report (Management Type, USP end point ID) plus
 * Corteca's live device list for online devices the report leaves blank. See `managementType.ts`.
 */
import { homesFromReport, isDeviceStub } from "@/web/lib/homeApStats";
import { deviceMgmt, MGMT_KINDS, type LiveMgmt, type MgmtKind } from "@/web/lib/managementType";

type Counts = Record<MgmtKind, number>;

export interface ManagementResponse {
  homes: { all: Counts; online: Counts; mixed: number; mixedOnline: number };
  devices: Record<MgmtKind, { online: number; offline: number }>;
  /** WiFi points per model and management type (every registered device), most devices first. */
  models: ({ model: string } & Counts)[];
  reportAt: string | null;
  readAt: string;
  liveDevices: number;
  warnings: string[];
}

const zero = (): Counts => ({ usp: 0, homeAgent: 0, unknown: 0 });

export function summariseManagement(rows: Record<string, string>[], live: LiveMgmt | null, reportAt: number | null, warnings: string[]): ManagementResponse {
  const homes = homesFromReport(rows, live);
  const all = zero(), online = zero();
  let mixed = 0, mixedOnline = 0;
  for (const h of homes) {
    all[h.mgmt]++;
    if (h.mgmtMixed) mixed++;
    if (h.online) { online[h.mgmt]++; if (h.mgmtMixed) mixedOnline++; }
  }

  const devices = Object.fromEntries(MGMT_KINDS.map((k) => [k, { online: 0, offline: 0 }])) as ManagementResponse["devices"];
  const byModel = new Map<string, Counts>();
  for (const r of rows) {
    if (isDeviceStub(r)) continue;
    const { kind } = deviceMgmt(r, live);
    devices[kind][r["Online status"]?.toLowerCase() === "true" ? "online" : "offline"]++;
    const model = (r["Model Name"] || r["Product Code"] || "No model reported").trim();
    const c = byModel.get(model) ?? zero();
    c[kind]++;
    byModel.set(model, c);
  }
  const models = [...byModel]
    .map(([model, c]) => ({ model, ...c }))
    .sort((a, b) => b.usp + b.homeAgent + b.unknown - (a.usp + a.homeAgent + a.unknown));

  return {
    homes: { all, online, mixed, mixedOnline },
    devices,
    models,
    reportAt: reportAt ? new Date(reportAt).toISOString() : null,
    readAt: new Date().toISOString(),
    liveDevices: live ? Object.keys(live).length : 0,
    warnings,
  };
}
