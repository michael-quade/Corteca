"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/web/lib/fetchWithAuth";
import type { NetworkMgmtResponse } from "@/web/lib/managementType";

// How a home network is managed (TR-369 / USP or legacy Home Agent) rarely changes, so one read
// per gateway per page load, shared by the summary drawer and the AP panels. Failures aren't kept.
const reads = new Map<string, Promise<NetworkMgmtResponse | null>>();

function load(gatewayMac: string): Promise<NetworkMgmtResponse | null> {
  let p = reads.get(gatewayMac);
  if (!p) {
    p = fetchWithAuth(`/api/network/${encodeURIComponent(gatewayMac)}/management`)
      .then(async (r) => {
        const body = (await r.json().catch(() => null)) as NetworkMgmtResponse | null;
        if (!r.ok || !body?.home) throw new Error("management type unavailable");
        return body;
      })
      .catch(() => { reads.delete(gatewayMac); return null; });
    reads.set(gatewayMac, p);
  }
  return p;
}

/** `undefined` while loading, `null` if it couldn't be read. */
export function useNetworkManagement(gatewayMac: string | null | undefined): NetworkMgmtResponse | null | undefined {
  const [state, setState] = useState<{ mac: string; data: NetworkMgmtResponse | null } | null>(null);
  useEffect(() => {
    if (!gatewayMac) return;
    let cancelled = false;
    void load(gatewayMac).then((data) => { if (!cancelled) setState({ mac: gatewayMac, data }); });
    return () => { cancelled = true; };
  }, [gatewayMac]);
  if (!gatewayMac) return null;
  return state?.mac === gatewayMac ? state.data : undefined;
}
