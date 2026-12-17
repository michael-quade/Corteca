"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/web/lib/fetchWithAuth";
import type { WalkCheckupResult } from "@/web/lib/birthcert/checkupWalk";
import type { CheckupRecord } from "@/web/lib/birthcert/types";
import type { WalkSide } from "../cert/CheckupReport";

export interface CheckupView {
  checkup: { id: string; revision: number; at: string; by: string; status: "draft" | "done"; finishedAt: string | null; result: WalkCheckupResult | null; record: CheckupRecord | null };
  install: WalkSide & { id: string; networkId: string; revision: number; sealedAt?: string };
}

/** One check-up with the sealed install it was compared with (history view, end of a check-up). */
export function useCheckupView(certId: string, checkupId: string | null) {
  const [data, setData] = useState<CheckupView | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!checkupId) return;
    let live = true;
    fetchWithAuth(`/api/birthcert/certificates/${encodeURIComponent(certId)}/checkups/${encodeURIComponent(checkupId)}`)
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error ?? `Failed (${r.status})`); return d as CheckupView; })
      .then((d) => { if (live) setData(d); })
      .catch((e) => { if (live) setError(e instanceof Error ? e.message : String(e)); });
    return () => { live = false; };
  }, [certId, checkupId]);
  return { data, error };
}
