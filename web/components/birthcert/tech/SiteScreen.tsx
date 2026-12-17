"use client";

import { useState } from "react";
import type { Compass, Dwelling, Site } from "@/web/lib/birthcert/types";
import type { ScreenProps } from "./screen.types";
import { BButton, BChip, BChips, BList, BNote, BPage, BRow, Radio } from "./ui";

/** B3 · Confirm the address: address, home type, floors, which way the front door faces. */
export function SiteScreen({ inst, onBack, onHelp, onNext }: ScreenProps & { onNext: () => void }) {
  const rec = inst.record!;
  const [site, setSite] = useState<Site>(rec.site);
  const [busy, setBusy] = useState(false);
  const [gpsMsg, setGpsMsg] = useState<string | null>(site.gps ? `Location pinned from this phone · ±${Math.round(site.gps.accuracy)} m` : null);
  const set = (p: Partial<Site>) => setSite((s) => ({ ...s, ...p }));

  const pin = () => {
    if (!navigator.geolocation) { setGpsMsg("This phone can't share its location here."); return; }
    setGpsMsg("Finding this phone's location…");
    navigator.geolocation.getCurrentPosition(
      (p) => { set({ gps: { lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy } }); setGpsMsg(`Location pinned from this phone · ±${Math.round(p.coords.accuracy)} m`); },
      () => setGpsMsg("Couldn't get the location. The typed address is enough."),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const next = async () => {
    setBusy(true);
    try { await inst.patch({ site }); onNext(); } catch { /* shown by the hook */ } finally { setBusy(false); }
  };

  return (
    <BPage
      onBack={onBack} onHelp={onHelp}
      title="Confirm the address"
      sub="This ties the certificate to the home. Check it against the house number."
      foot={<BButton variant="primary" disabled={!site.address.trim() || busy} onClick={next}>Next</BButton>}
    >
      <label className="flex flex-col gap-1">
        <span className="text-[13px] font-semibold">Service address</span>
        <input
          value={site.address} onChange={(e) => set({ address: e.target.value })} placeholder="Street and number, town"
          className="h-11 rounded-lg border border-[#C9CDD4] px-3 text-[15px] focus:border-[#005AFF] focus:outline-none focus:ring-2 focus:ring-[#005AFF]/20"
          autoComplete="street-address"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-[13px] font-semibold">Unit / apartment <span className="font-normal text-[#5B6270]">(optional)</span></span>
        <input value={site.unit} onChange={(e) => set({ unit: e.target.value })} className="h-11 rounded-lg border border-[#C9CDD4] px-3 text-[15px] focus:border-[#005AFF] focus:outline-none focus:ring-2 focus:ring-[#005AFF]/20" />
      </label>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] text-[#5B6270]">{gpsMsg ?? "Optional: pin the location from this phone."}</span>
        <BButton small onClick={pin}>{site.gps ? "Pin again" : "Pin location"}</BButton>
      </div>
      <span className="text-[13px] font-semibold">Home type</span>
      <BList role="radiogroup" label="Home type">
        {(["House", "Apartment", "Townhouse"] as Dwelling[]).map((d) => (
          <BRow key={d} role="radio" aria-checked={site.dwelling === d} onClick={() => set({ dwelling: d })}>
            <span className={site.dwelling === d ? "font-semibold" : ""}>{d}</span><Radio on={site.dwelling === d} />
          </BRow>
        ))}
      </BList>
      <div className="flex items-center justify-between">
        <span className="flex flex-col"><span className="text-[13px] font-semibold">Floors</span><span className="text-xs text-[#5B6270]">Each floor gets its own map</span></span>
        <span className="flex items-center gap-3">
          <button type="button" aria-label="One floor fewer" onClick={() => set({ floors: Math.max(1, site.floors - 1) })} className="h-9 w-9 rounded-full border border-[#C9CDD4] text-lg">−</button>
          <span className="w-4 text-center text-lg font-semibold" aria-live="polite">{site.floors}</span>
          <button type="button" aria-label="One floor more" onClick={() => set({ floors: Math.min(8, site.floors + 1) })} className="h-9 w-9 rounded-full bg-[#005AFF] text-lg text-white">+</button>
        </span>
      </div>
      <span className="text-[13px] font-semibold">Which way does the front door face?</span>
      <BChips>
        {(["N", "E", "S", "W"] as Compass[]).map((c) => <BChip key={c} on={site.doorFaces === c} onClick={() => set({ doorFaces: site.doorFaces === c ? "" : c })}>{{ N: "North", E: "East", S: "South", W: "West" }[c]}</BChip>)}
      </BChips>
      <BNote>Lines the floor plan up with the real house. Skip it if you're not sure.</BNote>
    </BPage>
  );
}
