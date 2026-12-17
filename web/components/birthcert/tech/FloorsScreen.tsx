"use client";

import { useRef, useState } from "react";
import { ghosts } from "@/web/lib/birthcert/plan";
import { ROOM_NAMES } from "@/web/lib/birthcert/types";
import { PlanSvg } from "../PlanSvg";
import { AddFloorSheet, DeviceSheet } from "./PlanSheets";
import { compressImage, pickPhoto } from "./photo";
import type { ScreenProps } from "./screen.types";
import { BButton, BCard, BChip, BChips, BNote, BPage, BSeg } from "./ui";
import { usePlanEditor, type Tool } from "./usePlanEditor";
import { withTarget } from "./installTarget";

const TOOL_HINT: Record<Tool, string> = {
  room: "Drag on the grid to draw a room. Tap a room to rename, move or resize it.",
  door: "Tap a wall to add a doorway. Tap a doorway again to remove it.",
  device: "Tap where the gateway or a Beacon sits to pin it.",
  stairs: "Tap where the stairs are. Pin them on every floor so the floors line up.",
};

/** B6 · Sketch the floors: room boxes, doors, stairs, device pins, extra floors, trace from a photo. */
export function FloorsScreen({ inst, onBack, onHelp, onNext }: ScreenProps & { onNext: () => void }) {
  const rec = inst.record!;
  const ed = usePlanEditor(inst, (m) => inst.fail(new Error(m)));
  const svgRef = useRef<SVGSVGElement>(null);
  const [adding, setAdding] = useState(false);
  const f = ed.cur;
  if (!f) return null;
  const sel = f.rooms.find((r) => r.id === ed.selRoom);
  const unpinned = rec.devices.filter((d) => (d.kind === "gateway" || d.kind === "beacon") && !rec.floors.some((g) => g.pins.some((p) => p.deviceId === d.id)));

  const trace = async (floorId: string = f.id) => {
    const file = await pickPhoto();
    if (!file) return;
    try { await inst.call("POST", `/api/install/photos?device=${encodeURIComponent(floorId)}&shot=trace`, undefined, await compressImage(file)); } catch { /* shown */ }
  };
  const untrace = async () => { if (f.tracePhotoId) await inst.call("DELETE", `/api/install/photos/${f.tracePhotoId}`).catch(() => undefined); };
  const next = async () => { await inst.flushFloors().catch(inst.fail); onNext(); };

  return (
    <BPage
      onBack={onBack} onHelp={onHelp}
      title="Sketch the floors"
      sub="Draw room boxes, then pin the gateway, Beacons and stairs."
      foot={<BButton variant="primary" disabled={!rec.floors.some((g) => g.rooms.length)} onClick={next}>Next: pick the test phone</BButton>}
    >
      <div className="flex items-center gap-1.5">
        <BChips>{(["room", "door", "device", "stairs"] as Tool[]).map((t) => <BChip key={t} on={ed.tool === t} onClick={() => ed.setTool(t)}>{t[0].toUpperCase() + t.slice(1)}</BChip>)}</BChips>
        <button type="button" aria-label="Undo" disabled={!ed.canUndo} onClick={ed.undoLast} className="ml-auto flex h-9 w-9 items-center justify-center rounded-full border border-[#C9CDD4] disabled:opacity-40">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-4" /></svg>
        </button>
      </div>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1"><BSeg label="Floors" options={rec.floors.map((g) => ({ value: g.id, label: g.name }))} value={f.id} onChange={ed.setFloorId} /></div>
        <BButton small onClick={() => setAdding(true)} disabled={rec.floors.length >= 8}>+ Floor</BButton>
      </div>
      <div className="flex-shrink-0 overflow-hidden rounded-xl border border-[#DADDE3]">
        <PlanSvg
          ref={svgRef} floor={f} label={`${f.name} floor plan`}
          options={{
            devices: rec.devices, grid: true, selectedRoom: ed.selRoom, doorFaces: rec.site.doorFaces, draft: ed.draft,
            trace: f.tracePhotoId ? withTarget(`/api/install/photos/${f.tracePhotoId}`) : null, ghosts: ghosts(rec.floors, f, rec.devices),
          }}
          onPointerDown={(e) => svgRef.current && ed.down(svgRef.current, e)}
          onPointerMove={(e) => svgRef.current && ed.move(svgRef.current, e)}
          onPointerUp={ed.up}
        />
        <div className="flex justify-between border-t border-[#DADDE3] px-3 py-1.5 text-[11px] text-[#5B6270]">
          <span>{f.stairs ? "Stairs pinned" : "No stairs pin"}</span><span>Grid snaps to 0.5 m</span>
        </div>
      </div>
      <BNote>{TOOL_HINT[ed.tool]}</BNote>
      {sel && (
        <BCard>
          <label className="flex items-center justify-between text-[13px] font-semibold" htmlFor="roomname"><span>Room name</span><span className="font-normal text-[#5B6270]">{sel.w} × {sel.h} m</span></label>
          <input id="roomname" list="roomlist" value={sel.name} onChange={(e) => ed.renameRoom(e.target.value)} onFocus={(e) => e.target.select()} className="h-11 rounded-lg border border-[#C9CDD4] px-3 text-[15px] focus:border-[#005AFF] focus:outline-none" />
          <datalist id="roomlist">{ROOM_NAMES.map((n) => <option key={n} value={n} />)}</datalist>
          <div className="flex justify-between"><BButton small onClick={() => ed.setSelRoom(null)}>Done</BButton><BButton small variant="danger" onClick={ed.deleteRoom}>Delete room</BButton></div>
        </BCard>
      )}
      <BCard className="flex-row items-center gap-3">
        <span className="flex flex-1 flex-col"><span className="text-sm font-semibold">{f.tracePhotoId ? "Tracing over a photo" : "Trace from a photo"}</span><span className="text-xs text-[#5B6270]">{f.tracePhotoId ? "The photo shows faintly under the grid." : "Snap an existing plan or fire-exit map and draw over it."}</span></span>
        {f.tracePhotoId ? <BButton small onClick={untrace}>Remove</BButton> : <BButton small onClick={() => void trace()}>Photo</BButton>}
      </BCard>
      {rec.floors.length < rec.site.floors && <BNote tone="warn">{rec.site.floors} floors expected from the address step; {rec.floors.length} drawn so far. Use + Floor.</BNote>}
      {unpinned.length > 0 && <BNote>Not pinned yet: {unpinned.map((d) => d.label).join(", ")}. Use the Device tool. The coverage map shows where they are.</BNote>}
      <BNote>Room names are what the homeowner will see on the coverage map, so use the names they use.</BNote>
      <DeviceSheet open={!!ed.pinAt} devices={rec.devices} floors={rec.floors} onPick={(id) => void ed.pinDevice(id)} onClose={ed.cancelPin} />
      {adding && (
        <AddFloorSheet
          open base={f} hasUpper={rec.floors.some((g) => g.level > 0)} onClose={() => setAdding(false)}
          onAdd={async (name, where, start) => { setAdding(false); const nf = await ed.addFloor(name, where, start); if (start === "trace" && nf) setTimeout(() => void trace(nf.id), 50); }}
        />
      )}
    </BPage>
  );
}
