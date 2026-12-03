"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/web/lib/fetchWithAuth";
import type { LiveMgmt } from "@/web/lib/managementType";

// Corteca's online device list by MAC → TR-369 / USP or Home Agent (fills what the deployment
// report leaves blank). One read per page load; the server keeps it 10 min.
let pending: Promise<LiveMgmt | null> | null = null;

function load(): Promise<LiveMgmt | null> {
  pending ??= fetchWithAuth("/api/fleet/management?view=live")
    .then(async (r) => {
      const body = (await r.json().catch(() => null)) as { live?: LiveMgmt } | null;
      if (!r.ok || !body?.live) throw new Error("live list unavailable");
      return body.live;
    })
    .catch(() => { pending = null; return null; });
  return pending;
}

/** `undefined` while loading, `null` if it couldn't be read (the report's labels are used alone). */
export function useLiveManagement(): LiveMgmt | null | undefined {
  const [live, setLive] = useState<LiveMgmt | null | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    void load().then((l) => { if (!cancelled) setLive(l); });
    return () => { cancelled = true; };
  }, []);
  return live;
}
