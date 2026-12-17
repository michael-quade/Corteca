"use client";

import Link from "next/link";
import { StatusPill } from "@/web/components/corteca/StatusPill";
import { TABLE_HEAD_ROW } from "@/web/components/corteca/styles";
import type { CertHeadline } from "@/web/lib/birthcert/summary";

export interface CertRow {
  id: string;
  networkId: string;
  workOrder: string;
  status: "draft" | "sealed" | "retired";
  revision: number;
  summary: CertHeadline | null;
  /** Latest check-up (the list returns one). */
  checkups?: { at: string; status: "draft" | "done"; flags: number | null }[];
  createdBy: string;
  updatedAt: string;
}

const TH = "px-3 py-2 text-left text-xs font-semibold text-neutral-700";
const TD = "px-3 py-2 text-sm text-neutral-800";
function checkupText(k?: { at: string; status: string; flags: number | null }): string {
  if (!k) return "—";
  if (k.status === "draft") return "In progress";
  return `${day(k.at)} · ${k.flags ? `${k.flags} change${k.flags === 1 ? "" : "s"}` : "as installed"}`;
}

const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—");

/** Installation certificates: one row per home + work order. */
export function CertificatesTable({ rows, showNetwork = true }: { rows: CertRow[]; showNetwork?: boolean }) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-neutral-500">No installation certificates yet.</p>;
  return (
    <div className="max-h-[60vh] overflow-auto rounded-xl ring-1 ring-neutral-200">
      <table className="w-full min-w-max border-collapse">
        <thead className="sticky top-0 z-10">
          <tr className={TABLE_HEAD_ROW}>
            <th className={TH}>Certificate</th>
            {showNetwork && <th className={TH}>Gateway</th>}
            <th className={TH}>Address</th>
                        <th className={TH}>Status</th>
            <th className={TH}>Rooms passing</th>
            <th className={TH}>Installed by</th>
            <th className={TH}>Sealed</th>
            <th className={TH}>Last check-up</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const s = r.summary;
            return (
              <tr key={r.id} className="border-t border-neutral-200 bg-white hover:bg-neutral-50">
                <td className={TD}><Link href={`/certificates/${encodeURIComponent(r.id)}`} className="font-medium text-blue-600 hover:underline">{r.id}</Link></td>
                {showNetwork && <td className={`${TD} font-mono text-xs`}><Link href={`/mcp-network-visualizer?network=${r.networkId}`} className="text-blue-600 hover:underline">{r.networkId}</Link></td>}
                <td className={TD}>{s?.address || "—"}</td>
                <td className={TD}>
                  {r.status === "retired"
                    ? <StatusPill tone="neutral">Retired</StatusPill>
                    : r.status === "sealed"
                    ? <StatusPill tone="info">Sealed</StatusPill>
                    : <StatusPill tone="neutral">Install in progress</StatusPill>}
                </td>
                <td className={TD}>{s ? `${s.roomsPass} of ${s.roomsTested}` : "—"}</td>
                <td className={TD}>{s?.technicianId ?? "—"}</td>
                <td className={TD}>{day(s?.sealedAt)}</td>
                <td className={TD}>{checkupText(r.checkups?.[0])}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
