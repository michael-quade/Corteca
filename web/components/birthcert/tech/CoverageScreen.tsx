"use client";

import { useMemo, useState } from "react";
import { heat } from "@/web/lib/birthcert/plan";
import { BSheet } from "../modals/BSheet";
import { HeatLegend } from "../HeatLegend";
import { PlanSvg } from "../PlanSvg";
import type { ScreenProps } from "./screen.types";
import { BButton, BChip, BChips, BList, BPage, BRow, BSeg } from "./ui";

const fmt = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} Gbps` : `${Math.round(m)} Mbps`);

/** B8 · Coverage: heatmap per floor, rooms against the target (weakest point per room). */
export function CoverageScreen({ inst, onBack, onHelp, onRetest, onNext, nextLabel = "Continue to sign-off", noteHint = "The customer sees this note." }: ScreenProps & { onRetest: () => void; onNext: () => void; nextLabel?: string; noteHint?: string }) {
  const rec = inst.record!;
  const sum = inst.summary!;
  const floors = rec.floors.filter((f) => f.rooms.length);
  const [floorId, setFloorId] = useState(floors[0]?.id ?? "");
  const [targetOpen, setTargetOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [target, setTarget] = useState(String(rec.targetMbps));
  const [note, setNote] = useState(rec.note);
  const f = floors.find((q) => q.id === floorId) ?? floors[0];
  const heatUrl = useMemo(() => (f ? heat(f, rec.points, rec.targetMbps) : null), [f, rec.points, rec.targetMbps]);
  const below = sum.rooms.filter((r) => r.tested && !r.pass).sort((a, b) => a.linkMbps - b.linkMbps);
  const weakest = below[0];

  return (
    <BPage
      onBack={onBack} onHelp={onHelp}
      title="Coverage"
      sub={<>{floors.map((g) => g.name).join(" + ")} · target <button type="button" className="font-semibold text-[#005AFF] underline" onClick={() => setTargetOpen(true)}>{fmt(rec.targetMbps)} link rate</button></>}
      foot={<>
        {below.length > 0 && <div className="grid grid-cols-2 gap-2.5"><BButton onClick={onRetest}>Fix and retest</BButton><BButton onClick={() => setNoteOpen(true)}>Accept with a note</BButton></div>}
        <BButton variant="primary" onClick={onNext} disabled={!sum.roomsTested}>{nextLabel}</BButton>
      </>}
    >
      <div className="rounded-xl bg-[#005AFF] px-4 py-3.5 text-white">
        <div className="text-xs text-[#DCE6FF]">Rooms meeting the target</div>
        <div className="text-[22px] font-semibold">{sum.roomsPass} of {sum.roomsTested} rooms</div>
        {sum.roomsTested < sum.roomsTotal && <div className="text-xs text-[#DCE6FF]">{sum.roomsTotal - sum.roomsTested} not tested</div>}
      </div>
      {floors.length > 1 && <BSeg label="Floors" options={floors.map((g) => ({ value: g.id, label: g.name }))} value={f?.id ?? ""} onChange={setFloorId} />}
      {f && (
        <div className="flex-shrink-0 overflow-hidden rounded-xl border border-[#DADDE3]">
          <PlanSvg floor={f} label={`Coverage map of the ${f.name} floor`} options={{ devices: rec.devices, heat: heatUrl, pinStyle: "white", doorFaces: rec.site.doorFaces }} />
          <div className="border-t border-[#DADDE3] px-3 py-1.5"><HeatLegend extra="G gateway · B Beacon" /></div>
        </div>
      )}
      {weakest && (
        <div className="rounded-lg bg-[#FFF8EE] p-3 text-[13px] text-amber-900">
          <b>{weakest.room} needs attention.</b> {fmt(weakest.linkMbps)} link at {weakest.signalDbm} dBm via the {weakest.apLabel}. Moving a Beacon closer, or adding one, usually fixes it.
        </div>
      )}
      <BList label="Rooms">
        {sum.rooms.filter((r) => r.floorId === f?.id).map((r) => (
          <BRow key={r.room}>
            <span className="flex flex-col"><span className="font-semibold">{r.room}</span><span className="text-xs text-[#5B6270]">{r.tested ? `${r.signalDbm} dBm · ${r.band} · ${r.apLabel}` : "Not tested"}</span></span>
            {r.tested ? <span className={`text-sm font-semibold ${r.pass ? "text-emerald-700" : "text-amber-700"}`}>{fmt(r.linkMbps)} · {r.pass ? "Pass" : "Below"}</span> : <span className="text-sm text-[#5B6270]">—</span>}
          </BRow>
        ))}
      </BList>
      {rec.note && <div className="rounded-[10px] bg-[#F1F3F6] px-3 py-2.5 text-[13px]"><b>Note on record:</b> {rec.note}</div>}
      <span className="text-xs text-[#5B6270]">Each room shows its weakest point. Link rate is what the gateway uses with this phone; real download speed is typically about half of it.</span>
      <BSheet open={targetOpen} onClose={() => setTargetOpen(false)} title="Target link rate" description="A room passes when its weakest point reaches this link rate. 600 Mbps of link rate is roughly 250 Mbps of real speed.">
        <BChips>{[300, 600, 1000, 1200].map((v) => <BChip key={v} on={target === String(v)} onClick={() => setTarget(String(v))}>{fmt(v)}</BChip>)}</BChips>
        <input type="number" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} className="h-11 rounded-lg border border-[#C9CDD4] px-3" aria-label="Target in Mbps" />
        <BButton variant="primary" onClick={() => { const v = Number(target); setTargetOpen(false); if (v > 0) void inst.patch({ targetMbps: v }).catch(() => undefined); }}>Set target</BButton>
      </BSheet>
      <BSheet open={noteOpen} onClose={() => setNoteOpen(false)} title="Note" description={`Say why the weak rooms are accepted and what would fix them. ${noteHint}`}>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} maxLength={1000} className="rounded-lg border border-[#C9CDD4] p-3 text-sm" />
        <BButton variant="primary" onClick={() => { setNoteOpen(false); void inst.patch({ note }).catch(() => undefined); }}>Save note</BButton>
      </BSheet>
    </BPage>
  );
}
