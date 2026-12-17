"use client";

import { useState } from "react";
import { CortecaCard } from "@/web/components/corteca/CortecaCard";
import { ConfirmModal } from "@/web/components/modals/ConfirmModal";
import { SHOT_NAME, type BirthRecord } from "@/web/lib/birthcert/types";

/** Sealed photos, each deletable on the homeowner's request (its hash stays in the seal). */
export function PhotosCard({ record, deleted, fileUrl, onDelete, folded, onToggleFold }: {
  record: BirthRecord;
  deleted: string[];
  fileUrl: (path: string) => string;
  onDelete: (photoId: string) => void;
  folded: boolean;
  onToggleFold: () => void;
}) {
  const [ask, setAsk] = useState<string | null>(null);
  const label = (deviceId: string, shot: string) => (shot === "trace" ? "Traced floor plan" : `${record.devices.find((d) => d.id === deviceId)?.label ?? ""} · ${SHOT_NAME[shot] ?? shot}`);
  return (
    <CortecaCard
      title="Photos" folded={folded} onToggleFold={onToggleFold} summary={`${record.photos.length - deleted.length} kept · ${deleted.length} deleted`}
      info="A homeowner can ask for photos to be removed. The photo is deleted, its hash stays in the manifest, so the seal check reports it as deleted and still verifies everything else."
    >
      {!record.photos.length ? <p className="text-sm text-neutral-500">No photos in this revision.</p> : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {record.photos.map((p) => {
            const gone = deleted.includes(p.id);
            return (
              <figure key={p.id} className="m-0 flex flex-col gap-1">
                {gone ? <div className="flex h-24 items-center justify-center rounded-lg bg-neutral-100 text-xs text-neutral-500">Deleted</div>
                  : <img src={fileUrl(`photos/${p.id}.jpg`)} alt={label(p.deviceId, p.shot)} loading="lazy" className="h-24 w-full rounded-lg object-cover" />}
                <figcaption className="text-xs text-neutral-700">{label(p.deviceId, p.shot)}</figcaption>
                {!gone && <button type="button" onClick={() => setAsk(p.id)} className="self-start text-xs font-medium text-blue-600 hover:underline">Delete on request</button>}
              </figure>
            );
          })}
        </div>
      )}
      <ConfirmModal
        isOpen={!!ask} onClose={() => setAsk(null)} onConfirm={() => ask && onDelete(ask)}
        title="Delete this photo?" confirmLabel="Delete photo"
        description="Do this only when the homeowner asks. The photo is removed from every revision for good; the seal check will list it as deleted on request."
      />
    </CortecaCard>
  );
}
