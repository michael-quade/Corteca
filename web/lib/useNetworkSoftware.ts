"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/web/lib/fetchWithAuth";
import type { NetworkSoftwareResponse } from "@/web/lib/networkSoftware";

// Firmware load + SW release per device of a home. One read per gateway and network snapshot
// (Refresh re-reads: an upgrade changes the load), shared by the summary drawer and the AP panels.
const reads = new Map<string, Promise<NetworkSoftwareResponse | null>>();

function load(gatewayMac: string, snapshot: string): Promise<NetworkSoftwareResponse | null> {
  const key = `${gatewayMac}|${snapshot}`;
  let p = reads.get(key);
  if (!p) {
    p = fetchWithAuth(`/api/network/${encodeURIComponent(gatewayMac)}/software`)
      .then(async (r) => {
        const body = (await r.json().catch(() => null)) as NetworkSoftwareResponse | null;
        if (!r.ok || !body?.devices) throw new Error("software unavailable");
        return body;
      })
      .catch(() => { reads.delete(key); return null; });
    reads.set(key, p);
  }
  return p;
}

/** `undefined` while loading, `null` if it couldn't be read. */
export function useNetworkSoftware(gatewayMac: string | null | undefined, snapshot: string | null): NetworkSoftwareResponse | null | undefined {
  const key = gatewayMac ? `${gatewayMac}|${snapshot ?? ""}` : "";
  const [state, setState] = useState<{ key: string; data: NetworkSoftwareResponse | null } | null>(null);
  useEffect(() => {
    if (!gatewayMac) return;
    let cancelled = false;
    void load(gatewayMac, snapshot ?? "").then((data) => { if (!cancelled) setState({ key, data }); });
    return () => { cancelled = true; };
  }, [gatewayMac, snapshot, key]);
  if (!gatewayMac) return null;
  return state?.key === key ? state.data : undefined;
}
