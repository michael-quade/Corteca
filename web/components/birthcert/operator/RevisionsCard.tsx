"use client";

import { CortecaCard } from "@/web/components/corteca/CortecaCard";
import { SealCheckList } from "../cert/SealCheckList";
import type { CertView } from "@/web/lib/birthcert/view";

/** Sealed revisions (pick one to view) and the seal check of the one on screen. */
export function RevisionsCard({ view, onPick }: { view: CertView; onPick: (rev: number) => void }) {
  return (
    <CortecaCard title="Seal and revisions" info="Each revision is sealed once and never changed. The check re-hashes every file against the revision's manifest, and the manifest against its seal.">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          {view.revisions.map((r) => (
            <button
              key={r.revision} type="button" onClick={() => onPick(r.revision)}
              className={`rounded-lg px-3 py-1.5 text-left text-sm ring-1 ${r.revision === view.manifest.revision ? "bg-blue-50 text-blue-700 ring-2 ring-blue-600" : "bg-white text-neutral-800 ring-neutral-300 hover:bg-neutral-50"}`}
            >
              <span className="font-semibold">Revision {r.revision}</span><br />
              <span className="text-xs">{new Date(r.sealedAt).toLocaleString()} · {r.seal.slice(0, 8)}…</span>
            </button>
          ))}
        </div>
        <SealCheckList verification={view.verification} />
      </div>
    </CortecaCard>
  );
}
