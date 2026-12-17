"use client";

import { CortecaCard } from "@/web/components/corteca/CortecaCard";
import { HealthTile } from "@/web/components/corteca/HealthTile";
import type { Summary } from "@/web/lib/birthcert/summary";
import type { BirthRecord } from "@/web/lib/birthcert/types";

const Icon = ({ d }: { d: string }) => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;

/** The technician's work in progress (not sealed yet). */
export function DraftCard({ record: r, summary: s }: { record: BirthRecord; summary: Summary }) {
  return (
    <CortecaCard title={`In progress · revision ${r.revision}`} info="What the technician has recorded so far. Nothing here is sealed until the customer signs.">
      <div className="grid grid-cols-2 gap-y-4 md:grid-cols-4 md:divide-x md:divide-neutral-200">
        <HealthTile icon={<Icon d="M4 11 12 4l8 7v9H4z" />} label="Address" value={<span className="text-base">{r.site.address || "—"}</span>} sub={`Started by ${r.technicianId}`} />
        <HealthTile icon={<Icon d="M4 5h16v14H4zM9 9h6" />} label="Photos" value={`${s.photosTaken} / ${s.photosRequired}`} sub={s.photosMissing.length ? `${s.photosMissing.length} missing` : "All taken"} />
        <HealthTile icon={<Icon d="M3 3h18v18H3zM3 12h18M12 3v18" />} label="Floors / rooms" value={`${r.floors.length} / ${s.roomsTotal}`} sub={`${r.devices.filter((d) => d.kind === "beacon").length} Beacon(s)`} />
        <HealthTile icon={<Icon d="M3 9a13 13 0 0 1 18 0M6.5 12.5a8 8 0 0 1 11 0M12 17v.01" />} label="Rooms tested" value={`${s.roomsTested} / ${s.roomsTotal}`} sub={s.roomsTested ? `${s.roomsPass} pass` : "Walk test not started"} />
      </div>
    </CortecaCard>
  );
}
