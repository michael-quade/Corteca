"use client";

import { useCallback, useRef, useState } from "react";
import { POINT_TIMEOUT_MS, SAMPLES_WANTED, SAMPLE_EVERY_MS } from "@/web/lib/birthcert/points";
import type { PhoneSample } from "@/web/lib/birthcert/types";
import { ApiError, api, type Install } from "./useInstall";
import { withTarget } from "./installTarget";

// One walk-test point (see web/lib/birthcert/scoring.md): the phone downloads filler from the
// dashboard to keep its WiFi link busy, while the server reads the gateway every 2.5 s. The gateway
// refreshes a station's figures about every 5 s; the first refresh may predate the traffic, so it is
// dropped and SAMPLES_WANTED more are needed, all on one AP (a roam starts the count again).

export interface Live { signalDbm?: number; linkMbps?: number; band?: string; apMac?: string; got: number; pct: number; phase: string }
type Signed = { sample: PhoneSample; sig: string };

export function useWalkTest(inst: Install) {
  const [live, setLive] = useState<Live | null>(null);
  const [running, setRunning] = useState(false);
  const stop = useRef<AbortController | null>(null);

  const cancel = useCallback(() => { stop.current?.abort(); }, []);

  const run = useCallback(async (floorId: string, x: number, y: number) => {
    const ctl = new AbortController();
    stop.current = ctl;
    setRunning(true);
    setLive({ got: 0, pct: 3, phase: "Starting traffic" });
    // Keep the link busy; the bytes are thrown away (this isn't a speed test).
    const traffic = fetch(withTarget("/api/install/traffic?seconds=40"), { signal: ctl.signal, cache: "no-store" })
      .then(async (r) => { const rd = r.body?.getReader(); while (rd && !(await rd.read()).done) { /* discard */ } })
      .catch(() => undefined);
    const t0 = Date.now();
    let kept: Signed[] = [];
    let firstTs: string | null = null;
    let missing = 0;
    try {
      while (Date.now() - t0 < POINT_TIMEOUT_MS && !ctl.signal.aborted) {
        await new Promise((r) => setTimeout(r, kept.length || firstTs ? SAMPLE_EVERY_MS : 1500));
        let s: Signed;
        try { s = await api<Signed>("POST", "/api/install/sample"); }
        catch (e) {
          if (e instanceof ApiError && e.body.notFound && ++missing < 3) continue;
          throw e;
        }
        const smp = s.sample;
        if (firstTs === null) firstTs = smp.ts;
        const last = kept[kept.length - 1]?.sample;
        if (last && last.apMac !== smp.apMac) kept = []; // roamed: count again on the new AP
        if (smp.ts !== firstTs && !kept.some((k) => k.sample.ts === smp.ts)) kept.push(s);
        const got = kept.length;
        setLive({
          signalDbm: smp.ewmaSignalDbm ?? smp.signalDbm, linkMbps: smp.estMbps, band: smp.band, apMac: smp.apMac,
          got, pct: 10 + (90 * got) / SAMPLES_WANTED,
          phase: got >= SAMPLES_WANTED ? "Saving" : `Reading the gateway (${got} of ${SAMPLES_WANTED})`,
        });
        if (got >= SAMPLES_WANTED) break;
      }
      if (ctl.signal.aborted) return null;
      if (kept.length < SAMPLES_WANTED) throw new Error("The gateway didn't refresh this phone's figures in time. Test again.");
      const d = await inst.call<{ point: { id: string } }>("POST", "/api/install/points", { floorId, x, y, samples: kept });
      return d.point.id;
    } catch (e) {
      inst.fail(e);
      return null;
    } finally {
      ctl.abort();
      await traffic;
      setRunning(false);
      setLive(null);
    }
  }, [inst]);

  return { live, running, run, cancel };
}
