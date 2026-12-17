"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./useInstall";
import type { ScreenProps } from "./screen.types";
import { BButton, BList, BNote, BPage, BRow, Radio } from "./ui";

interface Station { mac: string; apLabel: string; band: string; signalDbm?: number; name: string; since: string | null }

/**
 * Pick the walk-test phone. The dashboard sees the home's public IP, not this phone's, so it can't
 * recognise it: the technician picks it from the clients on the home WiFi (newest join first).
 */
export function PhoneScreen({ inst, onBack, onHelp, onNext }: ScreenProps & { onNext: () => void }) {
  const rec = inst.record!;
  const [list, setList] = useState<Station[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState(rec.phoneMac ?? "");

  const load = useCallback(async () => {
    setLoading(true);
    try { setList((await api<{ stations: Station[] }>("GET", "/api/install/stations")).stations); }
    catch (e) { inst.fail(e); setList((l) => l ?? []); }
    finally { setLoading(false); }
  }, [inst]);
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const next = async () => {
    try { if (picked !== rec.phoneMac) await inst.patch({ phoneMac: picked }); onNext(); } catch { /* shown */ }
  };
  const ago = (iso: string | null) => {
    const t = iso ? Date.parse(iso) : NaN;
    if (!Number.isFinite(t)) return "";
    const m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? "joined just now" : m < 60 ? `joined ${m} min ago` : m < 1440 ? `joined ${Math.round(m / 60)} h ago` : "";
  };

  return (
    <BPage
      onBack={onBack} onHelp={onHelp}
      title="Which phone are you testing with?"
      sub="Connect this phone to the customer's WiFi, then pick it below. The gateway measures the walk test for this phone."
      foot={<BButton variant="primary" disabled={!picked} onClick={next}>Next: walk test</BButton>}
    >
      <BNote>Not sure which is yours? Turn this phone&apos;s WiFi off and on again, then tap Refresh: it moves to the top.</BNote>
      <BButton small onClick={load} disabled={loading}>{loading ? "Reading the gateway…" : "Refresh"}</BButton>
      {list && list.length === 0 && !loading && <BNote tone="warn">The gateway lists no WiFi devices right now.</BNote>}
      {list && list.length > 0 && (
        <BList role="radiogroup" label="Devices on the home WiFi">
          {list.map((s) => (
            <BRow key={s.mac} role="radio" aria-checked={picked === s.mac} onClick={() => setPicked(s.mac)}>
              <span className="flex min-w-0 flex-col">
                <span className={`truncate ${picked === s.mac ? "font-semibold" : ""}`}>{s.name || "Unnamed device"}</span>
                <span className="text-xs text-[#5B6270]">{s.mac} · {s.band || "WiFi"}{s.signalDbm !== undefined ? ` · ${s.signalDbm} dBm` : ""} · {s.apLabel}{ago(s.since) ? ` · ${ago(s.since)}` : ""}</span>
              </span>
              <Radio on={picked === s.mac} />
            </BRow>
          ))}
        </BList>
      )}
    </BPage>
  );
}
