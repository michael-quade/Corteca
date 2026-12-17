"use client";

import { useRef, useState } from "react";
import { toMetres } from "@/web/lib/birthcert/plan";
import type { Floor } from "@/web/lib/birthcert/types";
import { PlanSvg } from "../PlanSvg";
import type { ScreenProps } from "./screen.types";
import { BButton, BList, BNote, BPage, BRow, BSeg } from "./ui";

/**
 * Check-up step 1: is every device where the certificate pinned it? "Still here" keeps the pin;
 * "Moved" lets the user tap the plan where it is now (the sealed spot stays as a dashed marker).
 */
export function PlacementScreen({ inst, onBack, onHelp, onNext }: ScreenProps & { onNext: () => void }) {
  const rec = inst.record!;
  const ck = rec.checkup!;
  const floors = rec.floors.filter((f) => f.pins.length);
  const [floorId, setFloorId] = useState(floors[0]?.id ?? "");
  const [moving, setMoving] = useState<string | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const f = floors.find((q) => q.id === floorId) ?? floors[0];
  const was = ck.installFloors.find((q) => q.id === f?.id);
  const label = (id: string) => rec.devices.find((d) => d.id === id)?.label ?? id;
  const pinned = rec.floors.flatMap((q) => q.pins.map((p) => p.deviceId));
  const done = pinned.filter((id) => ck.placement[id]).length;

  const mark = (deviceId: string, v: "same" | "moved") => {
    if (v === "same") {
      // Back to the sealed spot.
      const orig = ck.installFloors.flatMap((q) => q.pins.map((p) => ({ ...p, floorId: q.id }))).find((p) => p.deviceId === deviceId);
      if (orig) inst.setFloors(rec.floors.map((q) => (q.id === orig.floorId ? { ...q, pins: q.pins.map((p) => (p.deviceId === deviceId ? { ...p, x: orig.x, y: orig.y } : p)) } : q)));
      setMoving(null);
    } else setMoving(deviceId);
    void inst.call("PATCH", "/api/install/record", { placement: { [deviceId]: v } }).catch(() => undefined);
  };

  const tap = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!moving || !svg.current || !f) return;
    const m = toMetres(svg.current, e);
    const x = Math.round(Math.min(Math.max(m.x, 0), f.w) * 2) / 2, y = Math.round(Math.min(Math.max(m.y, 0), f.h) * 2) / 2;
    const next: Floor[] = rec.floors.map((q) => (q.id === f.id ? { ...q, pins: q.pins.map((p) => (p.deviceId === moving ? { ...p, x, y } : p)) } : q));
    inst.setFloors(next);
    setMoving(null);
  };

  // Sealed spots of devices marked as moved, drawn dashed.
  const ghosts = (was?.pins ?? []).filter((p) => ck.placement[p.deviceId] === "moved")
    .map((p) => ({ x: p.x, y: p.y, kind: rec.devices.find((d) => d.id === p.deviceId)?.kind }));

  return (
    <BPage
      onBack={onBack} onHelp={onHelp}
      title="Device placement"
      sub={`Is each device where it was at install? ${done} of ${pinned.length} checked`}
      foot={<BButton variant="primary" onClick={onNext}>{done < pinned.length ? "Continue (unchecked devices are noted)" : "Continue"}</BButton>}
    >
      {floors.length > 1 && <BSeg label="Floors" options={floors.map((g) => ({ value: g.id, label: g.name }))} value={f?.id ?? ""} onChange={(v) => { setFloorId(v); setMoving(null); }} />}
      {!f && <BNote tone="warn">The certificate has no devices pinned on its floor plans.</BNote>}
      {f && (
        <div className={`flex-shrink-0 overflow-hidden rounded-xl border ${moving ? "border-[#005AFF] ring-2 ring-[#005AFF]/30" : "border-[#DADDE3]"}`}>
          <PlanSvg ref={svg} floor={f} label={`Device placement on the ${f.name} floor`} options={{ devices: rec.devices, ghosts, pinStyle: "solid", doorFaces: rec.site.doorFaces }} onPointerDown={tap} />
        </div>
      )}
      {moving && <BNote>Tap the plan where the {label(moving)} is now.</BNote>}
      <BList label="Devices on this floor">
        {(f?.pins ?? []).map((p) => {
          const v = ck.placement[p.deviceId];
          return (
            <BRow key={p.deviceId}>
              <span className="flex flex-col">
                <span className="font-semibold">{label(p.deviceId)}</span>
                <span className="text-xs text-[#5B6270]">{v === "moved" ? "Moved: new spot on the plan" : v === "same" ? "Still where it was" : "Not checked yet"}</span>
              </span>
              <span className="flex gap-1.5">
                <BButton small variant={v === "same" ? "primary" : "default"} onClick={() => mark(p.deviceId, "same")}>Still here</BButton>
                <BButton small variant={v === "moved" ? "primary" : "default"} onClick={() => mark(p.deviceId, "moved")}>Moved</BButton>
              </span>
            </BRow>
          );
        })}
      </BList>
    </BPage>
  );
}
