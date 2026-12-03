"use client";

import { CortecaCard } from "@/web/components/corteca/CortecaCard";
import { HealthTile } from "@/web/components/corteca/HealthTile";
import { HBarChart } from "@/web/components/fleet/HBarChart";
import { ViewStatus } from "@/web/components/fleet/ViewStatus";
import { fmtInt, pctOf, prettyModel } from "@/web/lib/fleet/labels";
import { MGMT_COLOR, MGMT_KINDS, MGMT_META } from "@/web/lib/managementType";
import type { ManagementResponse } from "@/web/lib/fleet/management";
import type { FleetResource } from "@/web/lib/fleet/useFleetData";

const MODEL_ROWS = 12;

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
const ICONS = {
  usp: icon("M4 7h16M4 12h16M4 17h10M18 15l2 2-2 2"),
  homeAgent: icon("M3 11 12 4l9 7M5 10v10h14V10"),
  unknown: icon("M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01"),
  mixed: icon("M7 4v16M17 4v16M7 9h10M7 15h10"),
};

/**
 * Inventory → how homes and WiFi points are managed: TR-369 / USP or the legacy Home Agent.
 * Tiles count homes whose gateway is online (the report's online flag); the chart counts every
 * registered WiFi point by model.
 */
export function ManagementCard({ res }: { res: FleetResource<ManagementResponse> }) {
  const m = res.data;
  const info = "From the deployment report's Management Type, else a USP end point ID, else Corteca's live device list (online devices; Home Agent devices report an agent version). A home is managed the way its gateway is. TR-069 never appears: Corteca doesn't manage devices over TR-069.";
  if (!m) {
    return (
      <CortecaCard title="Managed via" info={info}>
        <ViewStatus loading={res.loading} error={res.error} what="management types" />
      </CortecaCard>
    );
  }
  const on = m.homes.online;
  const onTotal = on.usp + on.homeAgent + on.unknown;
  const allTotal = m.homes.all.usp + m.homes.all.homeAgent + m.homes.all.unknown;
  const models = m.models.slice(0, MODEL_ROWS);

  return (
    <CortecaCard title="Managed via" info={info}
      actions={<span className="text-xs text-neutral-500">Homes with the gateway online · {fmtInt(onTotal)} of {fmtInt(allTotal)}</span>}>
      <div className="space-y-6">
        {m.warnings.length > 0 && <p className="text-xs text-amber-700">{m.warnings.join(" · ")} — report labels only.</p>}
        <div className="grid grid-cols-2 gap-y-4 md:grid-cols-4 md:divide-x md:divide-neutral-200">
          {MGMT_KINDS.map((k) => (
            <HealthTile
              key={k} icon={ICONS[k]} label={MGMT_META[k].label} value={fmtInt(on[k])} hint={MGMT_META[k].hint}
              sub={`${pctOf(on[k], onTotal)} · ${fmtInt(m.homes.all[k])} of all homes`}
            />
          ))}
          <HealthTile icon={ICONS.mixed} label="Mixed homes" value={fmtInt(m.homes.mixedOnline)}
            sub={`${fmtInt(m.homes.mixed)} of all homes`} hint="Homes whose devices are managed in different ways, e.g. a Home Agent gateway with a USP Beacon" />
        </div>
        <section>
          <h3 className="mb-3 text-sm font-semibold text-neutral-900">WiFi points by model</h3>
          <HBarChart
            rows={models.map((r) => ({ label: prettyModel(r.model), usp: r.usp, homeAgent: r.homeAgent, unknown: r.unknown }))}
            series={MGMT_KINDS.map((k) => ({ key: k, label: MGMT_META[k].label, color: MGMT_COLOR[k] }))}
            labelWidth={190}
          />
          <p className="mt-2 text-xs text-neutral-500">
            Every registered WiFi point ({fmtInt(m.devices.usp.online + m.devices.usp.offline)} USP, {fmtInt(m.devices.homeAgent.online + m.devices.homeAgent.offline)} Home Agent,{" "}
            {fmtInt(m.devices.unknown.online + m.devices.unknown.offline)} not reported — {fmtInt(m.devices.unknown.online)} of those online: in the report as online, but not labelled in Corteca's live list).
          </p>
        </section>
      </div>
    </CortecaCard>
  );
}
