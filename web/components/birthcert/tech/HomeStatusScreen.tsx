"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchWithAuth } from "@/web/lib/fetchWithAuth";
import type { CertHeadline } from "@/web/lib/birthcert/summary";
import { lockIsLive, type Lock, type WorkKind } from "@/web/lib/birthcert/workShared";
import { BSheet } from "../modals/BSheet";
import { lockId } from "./installTarget";
import { BButton, BList, BNote, BPage, BRow } from "./ui";

interface CheckupRow { id: string; at: string; by: string; status: "draft" | "done"; lock: Lock | null; flags: number | null; roomsPass: number | null; roomsTested: number | null; moved: number | null }
interface HomeCert { id: string; status: "draft" | "sealed"; summary: CertHeadline | null; lock: Lock | null; createdBy: string; createdAt: string; checkups: CheckupRow[] }

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const time = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

/**
 * One home's Birth Cert: none yet → Create; install in progress → Continue; sealed → Check-up,
 * the certificate and past check-ups. Opening work takes this tab's lock; if someone else has it
 * open, they're named and the user may take over.
 */
export function HomeStatusScreen({ network, onBack, onOpen, external }: {
  network: string;
  onBack?: () => void;
  onOpen: (kind: "cert" | "checkup", id: string) => void;
  /** Open certificate pages in a new tab (inside the MCP visualizer's panel). */
  external?: boolean;
}) {
  const [cert, setCert] = useState<HomeCert | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [held, setHeld] = useState<{ mode: WorkKind; by: string; since: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetchWithAuth(`/api/birthcert/certificates?network=${encodeURIComponent(network)}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? `Failed (${r.status})`);
      setCert((d.certificates as HomeCert[])[0] ?? null);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); setCert(null); }
  }, [network]);
  useEffect(() => { void load(); }, [load]);

  const start = async (mode: WorkKind, takeOver = false) => {
    setBusy(true); setError(null); setHeld(null);
    try {
      const r = await fetchWithAuth("/api/birthcert/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ network, mode, lockId: lockId(), takeOver }) });
      const d = await r.json();
      if (r.status === 409 && d.locked) { setHeld({ mode, by: d.lockedBy, since: d.since }); return; }
      if (!r.ok) { setError(d.error ?? `Failed (${r.status})`); if (r.status === 409) void load(); return; }
      onOpen(d.kind === "checkup" ? "checkup" : "cert", d.kind === "checkup" ? d.checkupId : d.certId);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  const target = external ? "_blank" : undefined;
  const s = cert?.summary;
  const openCk = cert?.checkups.find((k) => k.status === "draft");
  const done = cert?.checkups.filter((k) => k.status === "done") ?? [];
  const busyBy = (l: Lock | null | undefined) => (lockIsLive(l) ? `${l.by} has it open since ${time(l.since)}` : null);

  let foot: React.ReactNode = null;
  if (cert === null) foot = <BButton variant="primary" disabled={busy} onClick={() => start("install")}>{busy ? "Reading the gateway…" : "Create Birth Cert"}</BButton>;
  else if (cert?.status === "draft") foot = <BButton variant="primary" disabled={busy} onClick={() => start("install")}>Continue the install</BButton>;
  else if (cert) foot = <BButton variant="primary" disabled={busy} onClick={() => start("checkup")}>{busy ? "Reading the gateway…" : openCk ? "Continue the check-up" : "Start a check-up"}</BButton>;

  return (
    <BPage onBack={onBack} title="Birth Cert" sub={network} foot={foot}>
      {error && <BNote tone="warn">{error}</BNote>}
      {cert === undefined && <div className="flex justify-center py-10"><span className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-200 border-t-[#005AFF]" /></div>}
      {cert === null && !error && <BNote>This home has no installation certificate yet. Create one: address, equipment photos, floor plan, a walk test room by room, and the customer&apos;s signature.</BNote>}
      {cert?.status === "draft" && (
        <BNote>Install in progress, started {when(cert.createdAt)} by {cert.createdBy}.{busyBy(cert.lock) ? ` ${busyBy(cert.lock)}.` : ""}</BNote>
      )}
      {cert?.status === "sealed" && s && (
        <div className="flex flex-col gap-1 rounded-xl bg-[#005AFF] px-4 py-3.5 text-white">
          <span className="text-xs text-[#DCE6FF]">Sealed {when(s.sealedAt)}{s.address ? ` · ${s.address}` : ""}</span>
          <span className="text-[20px] font-semibold">{s.roomsPass} of {s.roomsTested} rooms met the target</span>
          <a href={`/certificates/${encodeURIComponent(cert.id)}`} target={target} className="text-sm font-semibold text-white underline">View the certificate</a>
        </div>
      )}
      {openCk && <BNote>Check-up in progress, started {when(openCk.at)} by {openCk.by}.{busyBy(openCk.lock) ? ` ${busyBy(openCk.lock)}.` : ""}</BNote>}
      {cert?.status === "sealed" && (
        <BNote>A check-up compares device placement and coverage with the install: confirm where each device is, then walk the rooms again. It doesn&apos;t change the certificate.</BNote>
      )}
      {done.length > 0 && (
        <BList label="Past check-ups">
          {done.map((k) => (
            <BRow key={k.id}>
              <a href={`/certificates/${encodeURIComponent(cert!.id)}/checkups/${encodeURIComponent(k.id)}`} target={target} className="flex flex-1 flex-col text-inherit no-underline">
                <span className="font-semibold">{when(k.at)}</span>
                <span className="text-xs text-[#5B6270]">{k.by} · {k.roomsPass ?? 0} of {k.roomsTested ?? 0} rooms · {k.flags ? `${k.flags} change${k.flags === 1 ? "" : "s"}` : "as installed"}</span>
              </a>
              <span aria-hidden className="text-[#005AFF]">›</span>
            </BRow>
          ))}
        </BList>
      )}
      <BSheet open={!!held} onClose={() => setHeld(null)} title="Someone has this open" description={held ? `${held.by} has had it open since ${time(held.since)}. If you take over, they can't save any more changes; their work so far is kept.` : ""}>
        <BButton variant="primary" onClick={() => held && start(held.mode, true)}>Take over</BButton>
        <BButton onClick={() => setHeld(null)}>Cancel</BButton>
      </BSheet>
    </BPage>
  );
}
