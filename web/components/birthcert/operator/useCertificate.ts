"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchWithAuth } from "@/web/lib/fetchWithAuth";
import type { WalkCheckupResult } from "@/web/lib/birthcert/checkupWalk";
import type { Lock } from "@/web/lib/birthcert/workShared";
import type { Summary } from "@/web/lib/birthcert/summary";
import type { BirthRecord } from "@/web/lib/birthcert/types";
import type { CertView } from "@/web/lib/birthcert/view";

export interface AuditRow { id: number; at: string; role: string; actor: string; action: string; detail: string }
export interface CheckupRow { id: string; revision: number; at: string; by: string; status: "draft" | "done"; finishedAt: string | null; result: WalkCheckupResult | null; lock: Lock | null }

export interface CertificateData {
  cert: { id: string; networkId: string; workOrder: string; status: "draft" | "sealed" | "retired"; revision: number; createdBy: string; createdAt: string; lock: Lock | null; retired: { at: string; by: string; reason: string } | null };
  view: CertView | null;
  draft: { record: BirthRecord; summary: Summary } | null;
  audit: AuditRow[];
  checkups: CheckupRow[];
}

/** One certificate for the operator page (?rev= picks a sealed revision). */
export function useCertificate(id: string, rev: number | null) {
  const [data, setData] = useState<CertificateData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const res = await fetchWithAuth(`/api/birthcert/certificates/${encodeURIComponent(id)}${rev ? `?rev=${rev}` : ""}`);
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? `Failed (${res.status})`);
      setData(d);
      setError(null);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, [id, rev]);
  useEffect(() => { void load(); }, [load]);
  return { data, error, reload: load };
}

/** POST/DELETE helper for the page's actions; returns the JSON or throws its error. */
export async function certAction<T = Record<string, unknown>>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetchWithAuth(url, { method, ...(body !== undefined ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error ?? `Failed (${res.status})`);
  return d as T;
}
