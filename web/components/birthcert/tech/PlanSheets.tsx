"use client";

import { useState } from "react";
import type { DeviceRec, Floor } from "@/web/lib/birthcert/types";
import { BSheet } from "../modals/BSheet";
import { BButton, BChip, BChips, BList, BNote, BRow, Radio } from "./ui";

/** "Which device is here?" after a tap with the Device tool. */
export function DeviceSheet({ open, devices, floors, onPick, onClose }: {
  open: boolean;
  devices: DeviceRec[];
  floors: Floor[];
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const where = (d: DeviceRec) => {
    const fl = floors.find((g) => g.pins.some((q) => q.deviceId === d.id));
    return fl ? `Pinned on ${fl.name} · move here` : "Not pinned yet";
  };
  return (
    <BSheet open={open} onClose={onClose} title="Which device is here?">
      <BList>
        {devices.filter((d) => d.kind === "gateway" || d.kind === "beacon").map((d) => (
          <BRow key={d.id} onClick={() => onPick(d.id)}>
            <span className="flex flex-col"><span className="font-semibold">{d.label}</span><span className="text-xs text-[#5B6270]">{where(d)}</span></span>
            <span aria-hidden>›</span>
          </BRow>
        ))}
      </BList>
      <BButton onClick={onClose}>Cancel</BButton>
    </BSheet>
  );
}

type Where = "above" | "below" | "separate";
type Start = "copy" | "blank" | "trace";

/** Add a floor: name, where it is, and what to start from (prototype addFloorSheet). */
export function AddFloorSheet({ open, base, hasUpper, onAdd, onClose }: {
  open: boolean;
  base: Floor;
  hasUpper: boolean;
  onAdd: (name: string, where: Where, start: Start) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(hasUpper ? "Basement" : "Upper");
  const [custom, setCustom] = useState("");
  const [where, setWhere] = useState<Where>(hasUpper ? "below" : "above");
  const [start, setStart] = useState<Start>("copy");
  const pickName = (n: string) => {
    setName(n);
    if (n === "Basement") setWhere("below");
    else if (n === "Garage") setWhere("separate");
    else if (n !== "Other" && where === "separate") setWhere("above");
  };
  const final = name === "Other" ? custom.trim() || "Floor" : name;
  const starts: [Start, string, string][] = [
    ["copy", `Copy ${base.name}'s outline`, "Outer walls and stairs carry over; draw the rooms inside."],
    ["blank", "Blank grid", "For a different footprint, like a loft or garage."],
    ["trace", "Trace from a photo", "Snap an existing plan and draw over it."],
  ];
  return (
    <BSheet open={open} onClose={onClose} title="Add a floor">
      <span className="text-[13px] font-semibold">Name</span>
      <BChips>{["Upper", "Basement", "Attic", "Garage", "Other"].map((n) => <BChip key={n} on={name === n} onClick={() => pickName(n)}>{n === "Other" ? "Other…" : n}</BChip>)}</BChips>
      {name === "Other" && <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Floor name" className="h-11 rounded-lg border border-[#C9CDD4] px-3" />}
      <span className="text-[13px] font-semibold">Where is it?</span>
      <BChips>
        <BChip on={where === "above"} onClick={() => setWhere("above")}>Above {base.name}</BChip>
        <BChip on={where === "below"} onClick={() => setWhere("below")}>Below {base.name}</BChip>
        <BChip on={where === "separate"} onClick={() => setWhere("separate")}>Separate</BChip>
      </BChips>
      <span className="text-[13px] font-semibold">Start from</span>
      <BList role="radiogroup" label="Start from">
        {starts.map(([v, t, d]) => (
          <BRow key={v} role="radio" aria-checked={start === v} onClick={() => setStart(v)}>
            <span className="flex flex-col"><span className="font-semibold">{t}</span><span className="text-xs text-[#5B6270]">{d}</span></span><Radio on={start === v} />
          </BRow>
        ))}
      </BList>
      <BNote>Next, drop the Stairs pin where the stairs arrive. That lines this floor up with {base.name}, so devices on other floors show as faint markers.</BNote>
      <BButton variant="primary" onClick={() => onAdd(final, where, start)}>Add {final} floor</BButton>
      <BButton onClick={onClose}>Cancel</BButton>
    </BSheet>
  );
}
