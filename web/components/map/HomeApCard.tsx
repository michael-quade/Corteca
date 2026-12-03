"use client";

import { useMemo, useState, type ReactNode } from "react";
import { CortecaCard } from "@/web/components/corteca/CortecaCard";
import { HealthTile } from "@/web/components/corteca/HealthTile";
import { SegmentedControl } from "@/web/components/corteca/SegmentedControl";
import { HomeApTable } from "@/web/components/tables/HomeApTable";
import {
  homesFromReport, withMeshCounts, summariseHomes, bucketOf, bucketLabel, apCount, pct, GATEWAY_KIND_META,
  type GatewayKind, type ApMeasure,
} from "@/web/lib/homeApStats";
import { useMeshCounts } from "@/web/lib/useMeshCounts";
import { MeshCountStatus } from "./MeshCountStatus";
import { GatewayMixBar, ManagementMixBar } from "./GatewayMixBar";
import { useLiveManagement } from "@/web/lib/useLiveManagement";
import { MGMT_META, type MgmtKind } from "@/web/lib/managementType";
import { ApCountChart } from "./ApCountChart";

type Scope = "all" | "online";

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);
const HomeIcon = () => <Icon><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-5h4v5" /></Icon>;
const WifiIcon = () => <Icon><path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0" /><path d="M12 19.5h.01" /></Icon>;
const BeaconIcon = () => <Icon><rect x="7" y="3" width="10" height="18" rx="3" /><path d="M10 17h4" /></Icon>;
const FiberIcon = () => <Icon><rect x="3" y="8" width="18" height="10" rx="2" /><path d="M7 13h.01M11 13h.01M15 13h2M12 8V4" /></Icon>;
const TowerIcon = () => <Icon><path d="M12 10v11M8 21l4-11 4 11M9 17h6" /><path d="M8.5 6.5a5 5 0 0 1 7 0M6 4a8.5 8.5 0 0 1 12 0" /><circle cx="12" cy="9" r="1" /></Icon>;

const KIND_TILES: { kind: GatewayKind; icon: ReactNode }[] = [
  { kind: "beacon", icon: <BeaconIcon /> },
  { kind: "ont", icon: <FiberIcon /> },
  { kind: "fwa", icon: <TowerIcon /> },
];

/**
 * Network Map: WiFi devices per home across the whole deployment report (not the map's filters):
 * totals, primary gateway type, homes by device count, and a per-home table. Chart picks filter the table.
 * All homes = the report's registered devices; Gateway online = the homes the report lists online,
 * re-counted from Corteca's live mesh (the console's view), keeping those whose gateway is online there.
 */
export function HomeApCard({ rawRows, reportAt }: { rawRows: Record<string, string>[]; reportAt: number | null }) {
  const [scope, setScope] = useState<Scope>("all");
  const [kind, setKind] = useState<GatewayKind | null>(null);
  const [bucket, setBucket] = useState<number | null>(null);
  const [measure, setMeasure] = useState<ApMeasure>("configured");
  const [mgmt, setMgmt] = useState<MgmtKind | null>(null);
  const live = useLiveManagement();

  const allHomes = useMemo(() => homesFromReport(rawRows, live), [rawRows, live]);
  const reportOnline = useMemo(() => allHomes.filter((h) => h.online), [allHomes]);
  const onlineIds = useMemo(() => reportOnline.map((h) => h.homeId), [reportOnline]);
  const mesh = useMeshCounts(onlineIds, reportAt, scope === "online");
  const meshHomes = useMemo(() => withMeshCounts(reportOnline, mesh.counts), [reportOnline, mesh.counts]);
  const homes = useMemo(() => (scope === "online" ? meshHomes.filter((h) => h.online) : allHomes), [scope, meshHomes, allHomes]);
  const wentOffline = meshHomes.length - meshHomes.filter((h) => h.online).length;
  const reportOnly = mesh.loading ? 0 : meshHomes.filter((h) => h.source === "report").length;
  const s = useMemo(() => summariseHomes(homes), [homes]);
  const chart = useMemo(() => summariseHomes(homes, measure), [homes, measure]);
  const tableHomes = useMemo(
    () => homes.filter((h) => (!kind || h.kind === kind) && (!mgmt || h.mgmt === mgmt) && (bucket == null || bucketOf(apCount(h, measure)) === bucket)),
    [homes, kind, mgmt, bucket, measure],
  );
  const loose = useMemo(() => rawRows.filter((r) => !(r["Home WiFi ID"] ?? "").trim()).length, [rawRows]);

  if (!allHomes.length) return null;

  const filterText = [
    kind && GATEWAY_KIND_META[kind].label,
    mgmt && MGMT_META[mgmt].label,
    bucket != null && `${bucketLabel(bucket)} ${measure === "online" ? "online " : ""}WiFi device${bucket === 1 ? "" : "s"}`,
  ].filter(Boolean).join(" · ");

  return (
    <CortecaCard
      title="WiFi devices per home"
      info={`Whole deployment report, not the map's filters. A home is a Home WiFi ID; its gateway (primary RG) is the device whose MAC is the Home WiFi ID. All homes: WiFi devices = gateway + Beacons registered in the report; rows with only a MAC (no model, serial, firmware or role) are Corteca stubs and not counted. Managed via: the gateway's Management Type in the report (else its USP endpoint ID, else Corteca's live device list — Home Agent devices report an agent version), or what the home's other devices agree on. Gateway online: homes the report lists online, re-counted from Corteca's live mesh (the console's WiFi points); homes whose gateway is offline in the mesh are left out.${loose ? ` ${loose.toLocaleString()} devices with no Home WiFi ID are left out.` : ""}`}
      actions={
        <SegmentedControl<Scope>
          label="Homes" value={scope} onChange={(v) => { setScope(v); setKind(null); setMgmt(null); setBucket(null); }}
          options={[{ value: "all", label: "All homes" }, { value: "online", label: "Gateway online" }]}
        />
      }
    >
      <div className="space-y-6">
        <div className="-mt-2">
          <MeshCountStatus scope={scope} mesh={mesh} wentOffline={wentOffline} reportOnly={reportOnly} />
        </div>
        <div className="grid grid-cols-2 gap-y-4 md:grid-cols-5 md:divide-x md:divide-neutral-200">
          <HealthTile icon={<HomeIcon />} label="Homes" value={s.homes.toLocaleString()} sub={`${s.aps.toLocaleString()} WiFi devices`} />
          <HealthTile icon={<WifiIcon />} label="Avg WiFi devices per home" value={s.avg.toFixed(2)}
            sub={`${pct(s.buckets.filter((x) => x.bucket >= 2).reduce((n, x) => n + x.homes, 0), s.homes)} of homes have 2+`} />
          {KIND_TILES.map(({ kind: k, icon }) => (
            <HealthTile
              key={k} icon={icon} label={`${GATEWAY_KIND_META[k].label} as gateway`} value={s.byKind[k].toLocaleString()}
              sub={`${pct(s.byKind[k], s.homes)} of homes`} hint={GATEWAY_KIND_META[k].hint}
              onClick={() => setKind(kind === k ? null : k)}
            />
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="space-y-6">
            <section>
              <h3 className="mb-3 text-sm font-semibold text-neutral-900">Primary gateway (RG)</h3>
              <GatewayMixBar byKind={s.byKind} total={s.homes} selected={kind} onSelect={setKind} />
            </section>
            <section>
              <h3 className="mb-1 text-sm font-semibold text-neutral-900">Managed via</h3>
              <p className="mb-3 text-xs text-neutral-500">
                {live === undefined ? "Reading Corteca's live device list…" : live === null
                  ? "Corteca's live device list couldn't be read — the report's labels only."
                  : "The gateway's management protocol. Homes not reported are offline ones Corteca never labelled."}
                {s.mgmtMixed > 0 && ` ${s.mgmtMixed} home${s.mgmtMixed === 1 ? " mixes" : "s mix"} both.`}
              </p>
              <ManagementMixBar byMgmt={s.byMgmt} total={s.homes} selected={mgmt} onSelect={setMgmt} />
            </section>
          </div>
          <section>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-neutral-900">
                Homes by number of {measure === "online" ? "online " : ""}WiFi devices
              </h3>
              <SegmentedControl<ApMeasure>
                label="Count" value={measure} onChange={(v) => { setMeasure(v); setBucket(null); }}
                options={[{ value: "configured", label: "Configured APs" }, { value: "online", label: "Online APs" }]}
              />
            </div>
            <ApCountChart buckets={chart.buckets} total={chart.homes} measure={measure} selected={bucket} onSelect={setBucket} />
          </section>
        </div>

        <section>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-neutral-900">Homes</h3>
            {filterText && (
              <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-0.5 text-xs font-medium text-blue-700">
                {filterText}
                <button type="button" onClick={() => { setKind(null); setMgmt(null); setBucket(null); }} className="hover:underline" aria-label="Clear filter">
                  Clear
                </button>
              </span>
            )}
          </div>
          <HomeApTable homes={tableHomes} showSource={scope === "online"} />
        </section>
      </div>
    </CortecaCard>
  );
}
