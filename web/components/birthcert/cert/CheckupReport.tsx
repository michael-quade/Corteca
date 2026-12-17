"use client";

import { useMemo, useState } from "react";
import { heat } from "@/web/lib/birthcert/plan";
import type { WalkCheckupResult } from "@/web/lib/birthcert/checkupWalk";
import type { DeviceRec, Floor, Site, TestPoint } from "@/web/lib/birthcert/types";
import { HeatLegend } from "../HeatLegend";
import { PlanSvg } from "../PlanSvg";

/** What the report draws each side from: the sealed install, or the check-up. */
export interface WalkSide { floors: Floor[]; points: TestPoint[]; devices: DeviceRec[]; targetMbps: number; site?: Site }

const fmt = (m: number | null) => (m === null ? "—" : m >= 1000 ? `${(m / 1000).toFixed(1)} Gbps` : `${Math.round(m)} Mbps`);
const TH = "px-2.5 py-1.5 text-left text-xs font-semibold text-neutral-700";
const TD = "px-2.5 py-1.5 text-sm text-neutral-800";

function Map({ side, floor, title }: { side: WalkSide; floor: Floor; title: string }) {
  const url = useMemo(() => heat(floor, side.points, side.targetMbps), [floor, side.points, side.targetMbps]);
  return (
    <figure className="m-0 flex min-w-0 flex-1 flex-col gap-1">
      <figcaption className="text-xs font-semibold text-neutral-700">{title}</figcaption>
      <div className="overflow-hidden rounded-lg ring-1 ring-neutral-200">
        <PlanSvg floor={floor} label={`${title}: ${floor.name}`} options={{ devices: side.devices, heat: url, pinStyle: "white", doorFaces: side.site?.doorFaces }} />
      </div>
    </figure>
  );
}

/** A check-up against the sealed install: what changed, coverage then / now, rooms, devices. */
export function CheckupReport({ result: r, install, today }: { result: WalkCheckupResult; install: WalkSide; today: WalkSide }) {
  const floors = install.floors.filter((f) => f.rooms.length);
  const [floorId, setFloorId] = useState(floors[0]?.id ?? "");
  const fi = floors.find((f) => f.id === floorId) ?? floors[0];
  const ft = today.floors.find((f) => f.id === fi?.id);

  return (
    <div className="flex flex-col gap-4">
      <div className={`rounded-xl px-4 py-3 text-sm ${r.flags.length ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-900"}`}>
        <div className="font-semibold">{r.flags.length ? `${r.flags.length} change${r.flags.length === 1 ? "" : "s"} since install` : "As installed"}</div>
        {r.flags.length > 0 && <ul className="m-0 mt-1 list-disc pl-5">{r.flags.map((f) => <li key={f}>{f}</li>)}</ul>}
        <div className="mt-1 text-xs opacity-80">{r.roomsPass} of {r.roomsTested} rooms tested meet the {fmt(r.targetMbps)} link-rate target.</div>
      </div>

      {fi && (
        <section className="flex flex-col gap-2">
          {floors.length > 1 && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Floors">
              {floors.map((f) => (
                <button key={f.id} type="button" onClick={() => setFloorId(f.id)} aria-pressed={f.id === fi.id}
                  className={`rounded-lg px-3 py-1 text-sm ring-1 ${f.id === fi.id ? "bg-blue-50 text-blue-700 ring-blue-600" : "bg-white text-neutral-700 ring-neutral-300"}`}>{f.name}</button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            <Map side={install} floor={fi} title="At install" />
            {ft && <Map side={today} floor={ft} title="Check-up" />}
          </div>
          <HeatLegend extra="G gateway · B Beacon" />
        </section>
      )}

      <div className="overflow-auto rounded-xl ring-1 ring-neutral-200">
        <table className="w-full min-w-max border-collapse">
          <thead><tr className="bg-neutral-100"><th className={TH}>Room</th><th className={TH}>At install</th><th className={TH}>Check-up</th><th className={TH} /></tr></thead>
          <tbody>
            {r.rooms.map((q) => (
              <tr key={`${q.floorId}:${q.room}`} className="border-t border-neutral-200 bg-white">
                <td className={TD}>{q.room}{floors.length > 1 && <span className="text-xs text-neutral-500"> · {q.floor}</span>}</td>
                <td className={TD}>{fmt(q.installMbps)}</td>
                <td className={`${TD} ${q.worse ? "font-semibold text-red-700" : ""}`}>{q.todayMbps === null ? "Not tested" : fmt(q.todayMbps)}</td>
                <td className={TD}>{q.todayPass === null ? "" : q.worse ? "Worse" : q.todayPass ? "Pass" : "Below target"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {r.devices.length > 0 && (
        <div className="overflow-auto rounded-xl ring-1 ring-neutral-200">
          <table className="w-full min-w-max border-collapse">
            <thead><tr className="bg-neutral-100"><th className={TH}>Device</th><th className={TH}>Placement</th><th className={TH}>Backhaul at install</th><th className={TH}>Today</th></tr></thead>
            <tbody>
              {r.devices.map((d) => {
                const m = r.moved.find((x) => x.deviceId === d.deviceId);
                return (
                  <tr key={d.deviceId} className="border-t border-neutral-200 bg-white">
                    <td className={TD}>{d.label}</td>
                    <td className={`${TD} ${m ? "font-semibold text-amber-800" : ""}`}>{m ? (m.fromRoom === m.toRoom ? `Moved ${m.metres} m` : `${m.fromRoom} → ${m.toRoom}`) : r.unchecked.includes(d.label) ? "Not checked" : "Same spot"}</td>
                    <td className={TD}>{d.install}</td>
                    <td className={`${TD} ${d.worse ? "font-semibold text-red-700" : ""}`}>{d.today}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {r.line && <span className="text-sm text-neutral-700">Fiber line: {r.line.installDbm.toFixed(1)} dBm at install, {r.line.todayDbm === null ? "not read" : `${r.line.todayDbm.toFixed(1)} dBm`} at the check-up.</span>}
    </div>
  );
}
