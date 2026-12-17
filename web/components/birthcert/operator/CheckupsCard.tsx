"use client";

import Link from "next/link";
import { CortecaCard } from "@/web/components/corteca/CortecaCard";
import { StatusPill } from "@/web/components/corteca/StatusPill";
import { TABLE_HEAD_ROW } from "@/web/components/corteca/styles";
import { lockIsLive } from "@/web/lib/birthcert/workShared";
import type { CheckupRow } from "./useCertificate";

const TH = "px-3 py-2 text-left text-xs font-semibold text-neutral-700";
const TD = "px-3 py-2 text-sm text-neutral-800";
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

/** Check-ups of this certificate: device placement and coverage walked again, newest first. */
export function CheckupsCard({ certId, rows, onDiscard }: { certId: string; rows: CheckupRow[]; onDiscard?: (checkupId: string) => void }) {
  return (
    <CortecaCard title="Check-ups" info="Someone walks the home again with Birth Cert: confirms where each device is and re-tests the rooms. Start one from the MCP visualizer (Birth Cert) or the phone app. Check-ups never change the sealed certificate.">
      {!rows.length ? <p className="text-sm text-neutral-500">No check-ups yet.</p> : (
        <div className="max-h-[60vh] overflow-auto rounded-xl ring-1 ring-neutral-200">
          <table className="w-full min-w-max border-collapse">
            <thead className="sticky top-0"><tr className={TABLE_HEAD_ROW}><th className={TH}>Started</th><th className={TH}>By</th><th className={TH}>Result</th><th className={TH}>Rooms</th><th className={TH}>Devices moved</th></tr></thead>
            <tbody>
              {rows.map((k) => {
                const r = k.result;
                return (
                  <tr key={k.id} className="border-t border-neutral-200 bg-white hover:bg-neutral-50">
                    <td className={TD}>
                      {k.status === "done" ? <Link href={`/certificates/${encodeURIComponent(certId)}/checkups/${encodeURIComponent(k.id)}`} className="font-medium text-blue-600 hover:underline">{when(k.at)}</Link> : when(k.at)}
                    </td>
                    <td className={TD}>{k.by}</td>
                    <td className={TD}>
                      {k.status === "draft" ? (
                        <span className="flex items-center gap-2">
                          <StatusPill tone="neutral">{lockIsLive(k.lock) ? `In progress · ${k.lock.by}` : "In progress"}</StatusPill>
                          {onDiscard && <button type="button" onClick={() => onDiscard(k.id)} className="text-xs font-medium text-red-700 hover:underline">Discard</button>}
                        </span>
                      )
                        : r && r.flags.length ? <StatusPill tone="fair">{r.flags.length} change{r.flags.length === 1 ? "" : "s"}</StatusPill>
                        : <StatusPill tone="good">As installed</StatusPill>}
                    </td>
                    <td className={TD}>{r ? `${r.roomsPass} of ${r.roomsTested} pass` : "—"}</td>
                    <td className={TD}>{r ? r.moved.length : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </CortecaCard>
  );
}
