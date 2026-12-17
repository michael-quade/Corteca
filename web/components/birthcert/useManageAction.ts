"use client";

import { useEffect, useState } from "react";
import { discardCheckup, discardInstall, retireCertificate, type ManageResult } from "./manageApi";

export type ManageAction =
  | { kind: "install"; certId: string }
  | { kind: "checkup"; certId: string; checkupId: string }
  | { kind: "retire"; certId: string };

export const MANAGE_TITLE = { install: "Discard this install?", checkup: "Discard this check-up?", retire: "Retire this certificate?" };
export const MANAGE_GO = { install: "Discard and start over", checkup: "Discard check-up", retire: "Retire certificate" };

/**
 * State behind the discard / retire dialogs (phone sheet and desktop modal): the reason (retire),
 * busy, error, and who has it open when the server says so — the next run then takes over.
 */
export function useManageAction(action: ManageAction | null, onDone: () => void) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [held, setHeld] = useState<{ by: string; since: string } | null>(null);
  useEffect(() => { setReason(""); setError(null); setHeld(null); }, [action]);

  const run = async () => {
    if (!action) return;
    setBusy(true); setError(null);
    try {
      const takeOver = !!held;
      let r: ManageResult;
      if (action.kind === "install") r = await discardInstall(action.certId, takeOver);
      else if (action.kind === "checkup") r = await discardCheckup(action.certId, action.checkupId, takeOver);
      else r = await retireCertificate(action.certId, reason);
      if (r.ok) onDone();
      else setHeld({ by: r.lockedBy, since: r.since });
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  const kind = action?.kind ?? "install";
  return {
    kind, reason, setReason, busy, error, held, run,
    /** Retiring needs a reason. */
    ready: kind !== "retire" || reason.trim().length >= 3,
    goLabel: busy ? "Working…" : held ? `${MANAGE_GO[kind]} anyway` : MANAGE_GO[kind],
    heldText: held ? `${held.by} has had it open since ${new Date(held.since).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}. If you go ahead, their work is deleted too.` : null,
    text: kind === "retire" ? "retire" as const : kind === "checkup" ? "discardCheckup" as const : "discardInstall" as const,
  };
}
