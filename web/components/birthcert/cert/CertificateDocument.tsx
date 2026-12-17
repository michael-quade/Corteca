"use client";

import type { CertView } from "@/web/lib/birthcert/view";
import { HeatLegend } from "../HeatLegend";
import { EquipmentTable, PhotoGrid, RoomTable } from "./CertificateParts";

// The certificate as the homeowner and operator see it, laid out to print as a PDF (browser print).
// Prototype web/templates/certificate.html, restyled in the dashboard's blue. Images come through
// fileUrl() (operator or homeowner file route).

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const fmt = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} Gbps` : `${Math.round(m)} Mbps`);

export function CertificateDocument({ view, fileUrl, audience }: {
  view: Pick<CertView, "record" | "manifest" | "summary" | "verification" | "deletedPhotos">;
  fileUrl: (path: string) => string;
  audience: "homeowner" | "operator";
}) {
  const { record: r, manifest: m, summary: s, verification: v } = view;
  const gw = r.devices.find((d) => d.kind === "gateway");
  const dur = r.signOff ? (r.signOff.durationMin < 60 ? `${r.signOff.durationMin} min` : `${Math.floor(r.signOff.durationMin / 60)} h ${r.signOff.durationMin % 60} min`) : "";
  const tiles: [string, string][] = [
    ["Gateway", (gw?.nickname ? gw.model.replace(/^Nokia WiFi\s+/i, "") : gw?.label.replace(" (gateway)", "")) || "—"],
    ["Fiber line", r.line ? `${r.line.rxPowerDbm.toFixed(1)} dBm` : "—"],
    ["WiFi coverage", `${s.roomsPass} of ${s.roomsTested} rooms`],
    ["Floors", `${r.floors.length}`],
  ];
  return (
    <article className="cert mx-auto flex max-w-[850px] flex-col gap-5 border-t-[10px] border-blue-600 bg-white px-6 py-8 text-neutral-900 sm:px-10 print:max-w-none print:border-t-4 print:px-0 print:py-0">
      <header className="flex flex-wrap items-start justify-between gap-6">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-blue-700">{audience === "homeowner" ? "Homeowner copy" : "Operator view"}</span>
          <h1 className="m-0 text-3xl font-bold leading-tight">Installation certificate</h1>
          <span className="text-[15px] text-neutral-700">{[r.site.address, r.site.unit].filter(Boolean).join(", ") || "Address not given"} · {r.site.dwelling}, {r.floors.length} floor{r.floors.length === 1 ? "" : "s"}</span>
        </div>
        <div className="flex min-w-[230px] flex-col gap-0.5 rounded-xl border-2 border-blue-600 px-3.5 py-2.5 text-xs text-neutral-700">
          <b className="text-[13px] text-blue-800">Sealed {when(m.sealedAt)}</b>
          <span>Certificate {m.certificateId} · revision {m.revision}</span>
          <span className="font-mono text-[11px]" title={m.seal}>SHA-256 {m.seal.slice(0, 8)}…{m.seal.slice(-8)}</span>
          <span className={v.valid ? "font-semibold text-emerald-700" : "font-semibold text-red-700"}>{v.valid ? "✓ Seal checked: unchanged since sealing" : "✗ Seal check failed: something changed"}</span>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {tiles.map(([k, val]) => <div key={k} className="rounded-lg bg-neutral-100 px-3 py-2.5"><div className="text-[11px] text-neutral-600">{k}</div><div className="text-lg font-semibold">{val}</div></div>)}
      </div>

      {r.floors.map((f) => (
        <section key={f.id} aria-label={`${f.name} floor`} className="flex break-inside-avoid flex-wrap items-start gap-5">
          <div className="flex w-[340px] max-w-full flex-col gap-1.5">
            <h2 className="m-0 text-base font-semibold">Coverage map · {f.name}</h2>
            <img src={fileUrl(`plans/${f.id}.svg`)} alt={`Coverage map of the ${f.name} floor`} className="w-full rounded-md border border-neutral-200 bg-white" />
            <HeatLegend extra="G gateway · B Beacon" />
          </div>
          <div className="flex min-w-[260px] flex-1 flex-col gap-1.5">
            <h2 className="m-0 text-base font-semibold">Room by room · {f.name}</h2>
            <RoomTable rooms={s.rooms.filter((x) => x.floorId === f.id)} />
          </div>
        </section>
      ))}
      <span className="text-xs leading-snug text-neutral-600">
        Target {fmt(r.targetMbps)} link rate. Each room shows its weakest test point. Link rate is what the WiFi uses with the technician&apos;s phone at chest height, as reported by the gateway; real download speed is typically about half of it, and your devices may differ.
      </span>

      <section className="flex break-inside-avoid flex-col gap-1.5">
        <h2 className="m-0 text-base font-semibold">Equipment installed</h2>
        <EquipmentTable record={r} />
      </section>

      <section className="flex flex-col gap-1.5">
        <h2 className="m-0 text-base font-semibold">Photos ({r.photos.filter((p) => p.shot !== "trace").length})</h2>
        <PhotoGrid record={r} deleted={view.deletedPhotos} fileUrl={fileUrl} />
      </section>

      <div className="grid break-inside-avoid gap-5 sm:grid-cols-2">
        <section className="flex flex-col gap-1.5">
          <h2 className="m-0 text-base font-semibold">Notes</h2>
          <p className="m-0 text-[13px] leading-relaxed text-neutral-700">{r.note || "No issues noted."}</p>
        </section>
        <section className="flex flex-col gap-1.5">
          <h2 className="m-0 text-base font-semibold">Signed</h2>
          <div className="flex items-center gap-3">
            <img src={fileUrl("signature.png")} alt="Customer signature" className="h-12 max-w-[160px]" />
            <span className="text-xs leading-snug text-neutral-700">{r.signOff?.customerName || "Customer"}{r.signOff ? `, ${day(r.signOff.signedAt)}` : ""}<br />Installed by {r.technicianId}{dur ? ` · ${dur} on site` : ""}</span>
          </div>
        </section>
      </div>

      <footer className="border-t border-neutral-200 pt-3 text-xs leading-snug text-neutral-600">
        Your provider keeps this certificate with your home&apos;s records. This copy can be checked against the seal above: any change to the record after sealing shows up as a failed check. Later changes are saved as new, dated revisions; earlier ones stay as they were.
      </footer>
    </article>
  );
}
