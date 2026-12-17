"use client";

import { useRef, useState } from "react";
import { roomAt, toMetres } from "@/web/lib/birthcert/plan";
import { PlanSvg } from "../PlanSvg";
import type { ScreenProps } from "./screen.types";
import { BButton, BNote, BPage, BProgress, BSeg, BStat } from "./ui";
import { useWalkTest } from "./useWalkTest";

const rate = (m?: number) => (m === undefined ? "…" : m >= 1000 ? (m / 1000).toFixed(1) : String(Math.round(m)));

/** B7 · Walk test: tap where you stand, the gateway reads this phone's signal and link rate. */
export function WalkScreen({ inst, onBack, onHelp, onNext }: ScreenProps & { onNext: () => void }) {
  const rec = inst.record!;
  const sum = inst.summary!;
  const floors = rec.floors.filter((f) => f.rooms.length);
  const [floorId, setFloorId] = useState(floors[0]?.id ?? "");
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null);
  const [selPoint, setSelPoint] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const wt = useWalkTest(inst);
  const f = floors.find((q) => q.id === floorId) ?? floors[0];
  if (!f) {
    return <BPage onBack={onBack} onHelp={onHelp} title="Walk test" sub="Draw at least one room first."><BButton onClick={onBack}>Back to the floor plan</BButton></BPage>;
  }
  if (!rec.phoneMac) {
    return <BPage onBack={onBack} onHelp={onHelp} title="Walk test" sub="Pick the phone you're testing with first."><BButton onClick={onBack}>Back</BButton></BPage>;
  }
  const untested = sum.rooms.filter((r) => r.floorId === f.id && !r.tested).map((r) => r.room);
  const nextN = rec.points.filter((p) => p.floorId === f.id).reduce((m, p) => Math.max(m, p.n), 0) + 1;
  const selected = rec.points.find((p) => p.id === selPoint);
  const room = spot ? roomAt(f, spot.x, spot.y)?.name : null;
  const apLabel = (mac?: string) => rec.devices.find((d) => d.id === mac)?.label ?? mac ?? "";

  const tap = (e: React.PointerEvent<SVGSVGElement>) => {
    if (wt.running || !svgRef.current) return;
    const hit = (e.target as Element).closest?.("[data-point]")?.getAttribute("data-point");
    if (hit) { setSelPoint(hit); setSpot(null); return; }
    const p = toMetres(svgRef.current, e);
    setSelPoint(null);
    setSpot({ x: p.x, y: p.y });
  };
  const test = async () => {
    if (!spot) return;
    const id = await wt.run(f.id, spot.x, spot.y);
    if (id) setSpot(null);
  };
  const remove = async () => { if (selected) { await inst.call("DELETE", `/api/install/points/${selected.id}`).catch(() => undefined); setSelPoint(null); } };

  return (
    <BPage
      onBack={wt.running ? undefined : onBack} onHelp={onHelp}
      title={untested.length ? `Walk to the ${untested[0]}` : "Walk test"}
      sub={`${f.name} floor · ${sum.rooms.filter((r) => r.floorId === f.id && r.tested).length} of ${sum.rooms.filter((r) => r.floorId === f.id).length} rooms tested. Stand where people use devices, tap the spot and hold still.`}
      foot={wt.running
        ? <BButton onClick={wt.cancel}>Cancel</BButton>
        : <>
            <BButton variant="primary" disabled={!spot || !room} onClick={test}>{spot ? (room ? `Test this spot (${room})` : "Tap inside a room") : "Tap where you're standing"}</BButton>
            <BButton disabled={!rec.points.length} onClick={onNext}>Next: coverage</BButton>
          </>}
    >
      {floors.length > 1 && <BSeg label="Floors" options={floors.map((g) => ({ value: g.id, label: g.name }))} value={f.id} onChange={(v) => { setFloorId(v); setSpot(null); setSelPoint(null); }} />}
      <div className="flex-shrink-0 overflow-hidden rounded-xl border border-[#DADDE3]">
        <PlanSvg
          ref={svgRef} floor={f} label={`${f.name} floor plan with test points`}
          options={{ devices: rec.devices, points: rec.points, selectedPoint: selPoint, active: spot ? { ...spot, n: nextN } : null, pinStyle: "outline", doorFaces: rec.site.doorFaces }}
          onPointerDown={tap}
        />
      </div>
      {wt.live && (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <BStat label="Signal" value={wt.live.signalDbm ?? "…"} unit="dBm" />
            <BStat label="Link rate" value={rate(wt.live.linkMbps)} unit={(wt.live.linkMbps ?? 0) >= 1000 ? "Gbps" : "Mbps"} />
          </div>
          <BProgress pct={wt.live.pct} />
          <span className="text-[13px] text-[#5B6270]">{wt.live.phase}{wt.live.apMac ? ` · connected to the ${apLabel(wt.live.apMac)} on ${wt.live.band} · measured by the gateway` : ""}</span>
        </>
      )}
      {selected && !wt.running && (
        <div className="flex items-center justify-between gap-3 rounded-[10px] bg-[#F1F3F6] px-3 py-2.5 text-[13px] text-[#5B6270]">
          <span><b className="text-[#12141A]">Point {selected.n} · {selected.room}</b><br />{selected.signalDbm} dBm · {rate(selected.linkMbps)} {selected.linkMbps >= 1000 ? "Gbps" : "Mbps"} link · {selected.band} · {selected.apLabel}</span>
          <BButton small variant="danger" onClick={remove}>Remove</BButton>
        </div>
      )}
      {!wt.live && !selected && untested.length > 0 && <BNote>Still to test on this floor: {untested.join(", ")}.</BNote>}
      <BNote>The gateway reports the link rate it uses with this phone, not a speed test. This phone downloads a little data during each test to keep the link busy.</BNote>
    </BPage>
  );
}
