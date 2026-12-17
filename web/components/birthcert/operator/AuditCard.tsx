"use client";

import { CortecaCard } from "@/web/components/corteca/CortecaCard";
import { TABLE_HEAD_ROW } from "@/web/components/corteca/styles";
import type { AuditRow } from "./useCertificate";

const TH = "px-3 py-2 text-left text-xs font-semibold text-neutral-700";
const TD = "px-3 py-1.5 text-sm text-neutral-800";

/** Every action on the certificate, newest first. Sealing copies it into the sealed audit.log. */
export function AuditCard({ rows, folded, onToggleFold }: { rows: AuditRow[]; folded: boolean; onToggleFold: () => void }) {
  return (
    <CortecaCard title="Audit log" folded={folded} onToggleFold={onToggleFold} summary={`${rows.length} entries`}>
      <div className="max-h-[60vh] overflow-auto rounded-xl ring-1 ring-neutral-200">
        <table className="w-full min-w-max border-collapse">
          <thead className="sticky top-0"><tr className={TABLE_HEAD_ROW}><th className={TH}>Time</th><th className={TH}>Who</th><th className={TH}>Action</th><th className={TH}>Detail</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-neutral-200 bg-white hover:bg-neutral-50">
                <td className={`${TD} whitespace-nowrap`}>{new Date(r.at).toLocaleString()}</td>
                <td className={TD}>{r.role}{r.actor ? ` · ${r.actor}` : ""}</td>
                <td className={`${TD} font-mono text-xs`}>{r.action}</td>
                <td className={`${TD} max-w-[520px] truncate`} title={r.detail}>{r.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </CortecaCard>
  );
}
