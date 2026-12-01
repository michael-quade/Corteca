"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/web/lib/fetchWithAuth";
import { sanitiseWifiDetails } from "@/web/lib/wifiDetails";
import type { ApRadio } from "@/web/lib/wifiRadios";
import type { QoeAirtime } from "@/web/lib/qoeScore";

/** Reads of the gateway's radios per score, and the pause between them. */
export const AIRTIME_READS = 3;
const GAP_MS = 3000;

type Radios = Record<string, ApRadio[]>;
const NUMERIC = ["utilization", "utilizationAvg", "transmit", "receiveSelf", "receiveOther", "receiveOtherAvg", "noiseDbm", "noiseDbmAvg"] as const;

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

/** Per AP and radio (matched by position within its band), the median of every airtime value. */
export function medianRadios(samples: Radios[]): Radios {
  const last = samples[samples.length - 1] ?? {};
  const out: Radios = {};
  for (const [ap, radios] of Object.entries(last)) {
    out[ap] = radios.map((r) => {
      const nth = radios.filter((x) => x.band === r.band).indexOf(r);
      const same = samples.map((s) => (s[ap] ?? []).filter((x) => x.band === r.band)[nth]).filter((x): x is ApRadio => !!x);
      const merged: ApRadio = { ...r };
      for (const k of NUMERIC) merged[k] = median(same.map((x) => x[k]).filter((v): v is number => v != null));
      return merged;
    });
  }
  return out;
}

// Finished results per gateway + network snapshot, so remounting the drawer doesn't re-read.
const done = new Map<string, QoeAirtime>();
const LOADING: QoeAirtime = { state: "loading", reads: 0, total: AIRTIME_READS, radios: null };

/**
 * Radio airtime for the Home QoE score: AIRTIME_READS reads of the gateway a few seconds apart
 * (`/api/network/[mac]/airtime`), median per radio. Reports progress after each read; a failed
 * read is skipped, and if none succeeds the state is "error".
 */
export function useAirtimeSamples(gatewayMac: string | null, snapshot: string | null): QoeAirtime {
  const key = gatewayMac && snapshot ? `${gatewayMac}|${snapshot}` : null;
  const [state, setState] = useState<QoeAirtime>(() => (key && done.get(key)) || LOADING);

  useEffect(() => {
    if (!key || !gatewayMac) return;
    const cached = done.get(key);
    if (cached) { setState(cached); return; }
    setState(LOADING);
    let cancelled = false;
    void (async () => {
      const samples: Radios[] = [];
      for (let i = 0; i < AIRTIME_READS && !cancelled; i++) {
        if (i > 0) await new Promise((r) => setTimeout(r, GAP_MS));
        if (cancelled) return;
        const radios = await fetchWithAuth(`/api/network/${encodeURIComponent(gatewayMac)}/airtime`)
          .then(async (r) => (r.ok ? sanitiseWifiDetails(await r.json().catch(() => null))?.radios ?? null : null))
          .catch(() => null);
        if (radios && Object.keys(radios).length) samples.push(radios);
        if (!cancelled && i < AIRTIME_READS - 1) setState({ state: "loading", reads: i + 1, total: AIRTIME_READS, radios: null });
      }
      if (cancelled) return;
      const result: QoeAirtime = samples.length
        ? { state: "ready", reads: AIRTIME_READS, total: AIRTIME_READS, radios: medianRadios(samples) }
        : { state: "error", reads: AIRTIME_READS, total: AIRTIME_READS, radios: null };
      done.set(key, result);
      setState(result);
    })();
    return () => { cancelled = true; };
  }, [key, gatewayMac]);

  return key ? state : LOADING;
}
