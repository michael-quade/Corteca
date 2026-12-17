"use client";

import { useEffect, useState } from "react";
import { loadRecentNetworks, type RecentNetwork } from "@/web/lib/recentNetworks";
import { subscriberKey, subscriberName } from "@/web/lib/subscriberSearch";
import { useSubscriberSearch } from "@/web/lib/useSubscriberSearch";
import { BButton, BList, BNote, BPage, BRow } from "./ui";

const MAC = /^([0-9A-F]{2}[-:]?){5}[0-9A-F]{2}$/i;
const toMac = (s: string) => s.replace(/[^0-9a-f]/gi, "").toUpperCase().match(/../g)!.join("-");

/** Birth Cert, step 0 on a phone: which home? Search, a MAC, or a network opened recently. */
export function HomePickerScreen({ onPick, onBack }: { onPick: (networkId: string) => void; onBack?: () => void }) {
  const [q, setQ] = useState("");
  const { results, loading, error, search } = useSubscriberSearch();
  const [recent, setRecent] = useState<RecentNetwork[]>([]);
  useEffect(() => { setRecent(loadRecentNetworks().slice(0, 5)); }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (MAC.test(q.trim())) { onPick(toMac(q.trim())); return; }
    void search(q, "auto");
  };
  const homes = (results ?? []).flatMap((s) => (s.home_wifis ?? []).map((h) => ({
    key: `${subscriberKey(s)}:${h.id}`, id: String(h.root ?? h.id), name: subscriberName(s), model: h.pc ?? "", online: h.status?.online,
  })));

  return (
    <BPage onBack={onBack} title="Birth Cert" sub="Find the home: customer name, email, customer ID, gateway MAC or serial number.">
      <form onSubmit={submit} className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search for a home" autoFocus
          className="h-12 min-w-0 flex-1 rounded-xl border border-[#C9CDD4] px-3.5 text-base outline-none focus:border-[#005AFF] focus:ring-2 focus:ring-[#005AFF]/20" />
        <BButton type="submit" variant="primary" className="w-auto px-5" disabled={!q.trim() || loading}>{loading ? "…" : "Search"}</BButton>
      </form>
      {error && <BNote tone="warn">{error}</BNote>}
      {results && !homes.length && <BNote>No homes found.</BNote>}
      {homes.length > 0 && (
        <BList label="Homes">
          {homes.map((h) => (
            <BRow key={h.key} onClick={() => onPick(toMac(h.id))}>
              <span className="flex flex-col">
                <span className="font-semibold">{h.name}</span>
                <span className="text-xs text-[#5B6270]">{[h.model, toMac(h.id), h.online === false ? "offline" : ""].filter(Boolean).join(" · ")}</span>
              </span>
              <span aria-hidden className="text-[#005AFF]">›</span>
            </BRow>
          ))}
        </BList>
      )}
      {!results && recent.length > 0 && (
        <BList label="Opened recently in the network visualizer">
          {recent.map((r) => (
            <BRow key={r.networkId} onClick={() => onPick(r.networkId)}>
              <span className="flex flex-col">
                <span className="font-semibold">{r.label}</span>
                <span className="text-xs text-[#5B6270]">{[r.gatewayModel, r.networkId].filter(Boolean).join(" · ")}</span>
              </span>
              <span aria-hidden className="text-[#005AFF]">›</span>
            </BRow>
          ))}
        </BList>
      )}
    </BPage>
  );
}
