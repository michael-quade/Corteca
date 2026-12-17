"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchWithAuth } from "@/web/lib/fetchWithAuth";
import type { Summary } from "@/web/lib/birthcert/summary";
import type { BirthRecord } from "@/web/lib/birthcert/types";
import { lockHeaders, withTarget } from "./installTarget";

// The Birth Cert flow's record (an install or a check-up): load, patch (floors debounced), and the
// shared error toast. Requests carry ?cert= / ?checkup= and this tab's lock (installTarget.ts) and
// go through fetchWithAuth, so an expired sign-in opens the usual re-login dialog.

/** Why the flow can't go on: someone else took it over, or it was sealed / finished meanwhile. */
export interface Ended { reason: "taken" | "closed"; by?: string; message: string }

export interface InstallState {
  kind: "cert" | "checkup" | null;
  record: BirthRecord | null;
  summary: Summary | null;
  storage: { used: number; limit: number } | null;
  ended: Ended | null;
  error: string | null;
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly body: Record<string, unknown>) { super(message); }
}

export async function api<T = Record<string, unknown>>(method: string, url: string, body?: unknown, raw?: Blob): Promise<T> {
  const headers: Record<string, string> = lockHeaders();
  const init: RequestInit = { method, cache: "no-store", headers };
  if (raw) { init.body = raw; headers["Content-Type"] = raw.type || "application/octet-stream"; }
  else if (body !== undefined) { init.body = JSON.stringify(body); headers["Content-Type"] = "application/json"; }
  const res = await fetchWithAuth(withTarget(url), init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError((data as { error?: string }).error ?? `Request failed (${res.status})`, res.status, data as Record<string, unknown>);
  return data as T;
}

export function useInstall() {
  const [st, setSt] = useState<InstallState>({ kind: null, record: null, summary: null, storage: null, ended: null, error: null });
  const floorTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingFloors = useRef<BirthRecord["floors"] | null>(null);

  const fail = useCallback((e: unknown) => {
    if (e instanceof ApiError && e.status === 409 && e.body.takenOver) {
      setSt((s) => ({ ...s, ended: { reason: "taken", by: String(e.body.lockedBy ?? ""), message: e.message } })); return;
    }
    if (e instanceof ApiError && ((e.status === 409 && /sealed|finished|Open this again/.test(e.message)) || (e.status === 404 && e.body.gone))) {
      setSt((s) => ({ ...s, ended: { reason: "closed", message: e.message } })); return;
    }
    setSt((s) => ({ ...s, error: e instanceof Error ? e.message : String(e) }));
  }, []);

  const take = useCallback((d: { record?: BirthRecord; summary?: Summary }) => {
    if (d.record) setSt((s) => ({ ...s, record: d.record!, summary: d.summary ?? s.summary }));
  }, []);

  const load = useCallback(async () => {
    try {
      const d = await api<{ kind: "cert" | "checkup"; record: BirthRecord; summary: Summary; storage: InstallState["storage"] }>("GET", "/api/install/record");
      setSt((s) => ({ ...s, kind: d.kind, record: d.record, summary: d.summary, storage: d.storage }));
    } catch (e) { fail(e); }
  }, [fail]);

  useEffect(() => { void load(); }, [load]);

  const flushFloors = useCallback(async () => {
    if (floorTimer.current) clearTimeout(floorTimer.current);
    floorTimer.current = null;
    const floors = pendingFloors.current;
    pendingFloors.current = null;
    if (floors) take(await api("PATCH", "/api/install/record", { floors }));
  }, [take]);

  const patch = useCallback(async (body: Partial<BirthRecord>) => {
    try {
      await flushFloors();
      take(await api("PATCH", "/api/install/record", body));
    } catch (e) { fail(e); throw e; }
  }, [flushFloors, take, fail]);

  /** Floor edits: shown at once, saved 600 ms after the last change. */
  const setFloors = useCallback((floors: BirthRecord["floors"]) => {
    setSt((s) => (s.record ? { ...s, record: { ...s.record, floors } } : s));
    pendingFloors.current = floors;
    if (floorTimer.current) clearTimeout(floorTimer.current);
    floorTimer.current = setTimeout(() => { flushFloors().catch(fail); }, 600);
  }, [flushFloors, fail]);

  const call = useCallback(async <T,>(method: string, url: string, body?: unknown, raw?: Blob) => {
    try {
      await flushFloors();
      const d = await api<T & { record?: BirthRecord; summary?: Summary }>(method, url, body, raw);
      take(d);
      return d;
    } catch (e) { fail(e); throw e; }
  }, [flushFloors, take, fail]);

  const clearError = useCallback(() => setSt((s) => ({ ...s, error: null })), []);
  return { ...st, load, patch, setFloors, flushFloors, call, fail, clearError, setRecord: take };
}

export type Install = ReturnType<typeof useInstall>;
