"use client";

import type { RoomResult } from "@/web/lib/birthcert/summary";
import { SHOT_NAME, type BirthRecord } from "@/web/lib/birthcert/types";

const fmt = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} Gbps` : `${Math.round(m)} Mbps`);
const TH = "px-2.5 py-1.5 text-left text-[11.5px] font-semibold text-neutral-700";
const TD = "border-t border-neutral-200 px-2.5 py-1.5 text-[12.5px]";

/** Rooms of one floor, strongest first, with pass / below against the target. */
export function RoomTable({ rooms }: { rooms: RoomResult[] }) {
  const sorted = [...rooms].sort((a, b) => Number(b.tested) - Number(a.tested) || b.linkMbps - a.linkMbps);
  return (
    <table className="w-full border-separate border-spacing-0 overflow-hidden rounded-lg ring-1 ring-neutral-300">
      <thead className="bg-neutral-100"><tr><th scope="col" className={TH}>Room</th><th scope="col" className={TH}>Signal</th><th scope="col" className={TH}>Link rate</th><th scope="col" className={TH}>Result</th></tr></thead>
      <tbody>
        {sorted.map((r) => (
          <tr key={r.room}>
            <th scope="row" className={`${TD} text-left font-medium`}>{r.room}</th>
            {r.tested ? (
              <>
                <td className={TD}>{r.signalDbm} dBm</td>
                <td className={TD}>{fmt(r.linkMbps)}</td>
                <td className={`${TD} font-semibold ${r.pass ? "text-emerald-700" : "text-amber-700"}`}>{r.pass ? "Pass" : "Below"}</td>
              </>
            ) : <td className={`${TD} text-neutral-500`} colSpan={3}>Not tested</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Gateway, Beacons, line and anything added by hand. */
export function EquipmentTable({ record: r }: { record: BirthRecord }) {
  const conn = (d: BirthRecord["devices"][number]) => {
    if (d.kind === "gateway") return r.line ? `Fiber, ${r.line.rxPowerDbm.toFixed(1)} dBm` : "Gateway";
    if (d.kind === "line") return "Access line";
    const b = d.backhaul;
    if (!b || b.type === "None") return "—";
    return b.type === "Ethernet" ? `Cable${b.linkMbps ? `, ${fmt(b.linkMbps)} link` : ""}` : `Wireless${b.signalDbm !== undefined ? `, ${b.signalDbm} dBm` : ""}${b.linkMbps ? `, ${fmt(b.linkMbps)} link` : ""}`;
  };
  return (
    <table className="w-full border-separate border-spacing-0 overflow-hidden rounded-lg ring-1 ring-neutral-300">
      <thead className="bg-neutral-100"><tr><th scope="col" className={TH}>Device</th><th scope="col" className={TH}>Where</th><th scope="col" className={TH}>Serial</th><th scope="col" className={TH}>Connection</th></tr></thead>
      <tbody>
        {r.devices.map((d) => (
          <tr key={d.id}>
            <th scope="row" className={`${TD} text-left font-medium`}>{d.label}{d.nickname && d.model && <span className="block text-xs font-normal text-neutral-500">{d.model.replace(/^Nokia WiFi\s+/i, "")}</span>}</th>
            <td className={TD}>{d.room || "—"}</td>
            <td className={TD}>{d.serial ? `…${d.serial.slice(-4)}` : "—"}</td>
            <td className={TD}>{conn(d)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Equipment photos (removed ones counted, not shown). */
export function PhotoGrid({ record: r, deleted, fileUrl }: { record: BirthRecord; deleted: string[]; fileUrl: (path: string) => string }) {
  const label = (deviceId: string, shot: string) => (shot === "trace" ? "Traced floor plan" : `${r.devices.find((d) => d.id === deviceId)?.label ?? ""} · ${SHOT_NAME[shot] ?? shot}`);
  const shown = r.photos.filter((p) => !deleted.includes(p.id));
  const gone = r.photos.length - shown.length;
  return (
    <>
      {shown.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {shown.map((p) => (
            <figure key={p.id} className="m-0 flex flex-col gap-0.5">
              <img src={fileUrl(`photos/${p.id}.jpg`)} alt={label(p.deviceId, p.shot)} loading="lazy" className="h-[72px] w-full rounded-lg bg-neutral-200 object-cover" />
              <figcaption className="text-[10.5px] text-neutral-700">{label(p.deviceId, p.shot)}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {gone > 0 && <span className="text-xs text-neutral-600">{gone} photo{gone === 1 ? "" : "s"} deleted on the homeowner&apos;s request. The seal still covers everything else.</span>}
      {!r.photos.length && <span className="text-xs text-neutral-600">No photos kept{r.signOff && !r.signOff.photosConsent ? " (the customer didn't agree to keep them)" : ""}.</span>}
    </>
  );
}
