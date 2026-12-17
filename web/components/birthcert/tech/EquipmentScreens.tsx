"use client";

import { useState } from "react";
import { SHOTS, SHOT_NAME, type DeviceRec } from "@/web/lib/birthcert/types";
import { BSheet } from "../modals/BSheet";
import { compressImage, pickPhoto } from "./photo";
import type { ScreenProps } from "./screen.types";
import type { Install } from "./useInstall";
import { BButton, BList, BNote, BPage, BRow, Radio, Tick } from "./ui";
import { withTarget } from "./installTarget";

const DEFAULT_ROOMS = ["Kitchen", "Living room", "Office", "Bedroom", "Hallway"];

/** Guided shot list for one device: one row per required photo, a tick and thumbnail once taken. */
function ShotRows({ inst, device }: { inst: Install; device: DeviceRec }) {
  const [busy, setBusy] = useState<string | null>(null);
  const rec = inst.record!;
  const take = async (shot: string) => {
    const file = await pickPhoto();
    if (!file) return;
    setBusy(shot);
    try {
      const blob = await compressImage(file);
      await inst.call("POST", `/api/install/photos?device=${encodeURIComponent(device.id)}&shot=${shot}`, undefined, blob);
    } catch { /* shown by the hook */ } finally { setBusy(null); }
  };
  return (
    <BList label={`${device.label} photos`}>
      {(SHOTS[device.kind] ?? []).map((shot) => {
        const p = rec.photos.find((q) => q.deviceId === device.id && q.shot === shot);
        return (
          <BRow key={shot} onClick={() => take(shot)} aria-label={`${p ? "Retake" : "Take"} ${SHOT_NAME[shot]} photo`}>
            <span className="flex items-center gap-3">
              {p && <img src={withTarget(`/api/install/photos/${p.id}`)} alt="" className="h-10 w-10 rounded-md object-cover" />}
              <span className="flex flex-col">
                <span className="font-semibold">{SHOT_NAME[shot]}</span>
                <span className="text-xs text-[#5B6270]">{busy === shot ? "Saving…" : p ? `Taken · ${Math.round(p.bytes / 1024)} KB · tap to retake` : "Required"}</span>
              </span>
            </span>
            {p ? <Tick /> : <span className="text-sm font-semibold text-[#005AFF]">Take photo</span>}
          </BRow>
        );
      })}
    </BList>
  );
}

/** B4 · Photograph the gateway (and the fiber wall plate). */
export function EquipmentScreen({ inst, onBack, onHelp, onNext }: ScreenProps & { onNext: () => void }) {
  const rec = inst.record!;
  const gw = rec.devices.find((d) => d.kind === "gateway");
  const line = rec.devices.find((d) => d.kind === "line");
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    try { await inst.call("POST", "/api/install/devices"); } catch { /* shown */ } finally { setRefreshing(false); }
  };
  return (
    <BPage
      onBack={onBack} onHelp={onHelp}
      title="Photograph the gateway"
      sub="Show where it sits, its label, and where the cable comes in. Equipment only, please."
      foot={<BButton variant="primary" onClick={onNext}>Next</BButton>}
    >
      {gw ? (
        <>
          <div className="flex items-center justify-between rounded-[10px] bg-[#F1F3F6] px-3 py-2.5 text-[13px] text-[#5B6270]">
            <span><b className="text-[#12141A]">{gw.label}</b><br />{gw.nickname && gw.model ? `${gw.model.replace(/^Nokia WiFi\s+/i, "")} · ` : ""}Serial ending {gw.serial.slice(-4) || "—"}{rec.gateway?.firmware ? ` · ${rec.gateway.firmware}` : ""}</span>
          </div>
          <ShotRows inst={inst} device={gw} />
        </>
      ) : <BNote tone="warn">The gateway hasn't been read yet. Check it's online, then re-read.</BNote>}
      {line && (
        <>
          <span className="text-[13px] font-semibold">Fiber wall plate{rec.line ? ` · ${rec.line.rxPowerDbm.toFixed(1)} dBm at install` : ""}</span>
          <ShotRows inst={inst} device={line} />
        </>
      )}
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] text-[#5B6270]">{rec.devices.filter((d) => d.kind === "beacon").length} Beacon(s) read from the gateway.</span>
        <BButton small onClick={refresh} disabled={refreshing}>{refreshing ? "Reading…" : "Re-read"}</BButton>
      </div>
    </BPage>
  );
}

/** B5 · Where is this Beacon? Room (radio list) and its photos. */
export function BeaconScreen({ inst, onBack, onHelp, onNext, device, index, count }: ScreenProps & { onNext: () => void; device: DeviceRec; index: number; count: number }) {
  const rec = inst.record!;
  const [custom, setCustom] = useState<string | null>(null);
  const fromPlan = rec.floors.flatMap((f) => f.rooms.map((r) => r.name));
  const options = [...new Set([...(fromPlan.length ? fromPlan : DEFAULT_ROOMS), ...(device.room ? [device.room] : [])])];
  const setRoom = (room: string) => inst.patch({ devices: rec.devices.map((d) => (d.id === device.id ? { ...d, room } : d)) }).catch(() => undefined);
  const bh = device.backhaul;
  const bhText = !bh || bh.type === "None" ? "Backhaul not reported"
    : bh.type === "Ethernet" ? `Connected by cable${bh.linkMbps ? ` · ${bh.linkMbps >= 1000 ? `${bh.linkMbps / 1000} Gbps` : `${bh.linkMbps} Mbps`} link` : ""}`
    : `Connected wirelessly${bh.signalDbm !== undefined ? ` · ${bh.signalDbm} dBm` : ""}${bh.linkMbps ? ` · ${bh.linkMbps >= 1000 ? `${(bh.linkMbps / 1000).toFixed(1)} Gbps` : `${bh.linkMbps} Mbps`} link` : ""}`;
  return (
    <BPage
      onBack={onBack} onHelp={onHelp}
      title={`Where is the ${device.label}?`}
      sub={`Beacon ${index + 1} of ${count}. This names it on the coverage map and on the customer's certificate.`}
      foot={<BButton variant="primary" onClick={onNext}>Next</BButton>}
    >
      <BList role="radiogroup" label={`Where is ${device.label}`}>
        {options.map((n) => (
          <BRow key={n} role="radio" aria-checked={device.room === n} onClick={() => setRoom(n)}>
            <span className={device.room === n ? "font-semibold" : ""}>{n}</span><Radio on={device.room === n} />
          </BRow>
        ))}
        <BRow onClick={() => setCustom("")}><span>Custom</span><Radio on={false} /></BRow>
      </BList>
      <div className="flex items-center gap-2 text-[13px] text-[#5B6270]">
        <span className={`h-2 w-2 rounded-full ${device.online === false ? "bg-amber-600" : "bg-emerald-700"}`} />{device.online === false ? "Offline · " : ""}{bhText}
      </div>
      <ShotRows inst={inst} device={device} />
      <BSheet open={custom !== null} onClose={() => setCustom(null)} title="Room name">
        <input autoFocus value={custom ?? ""} onChange={(e) => setCustom(e.target.value)} className="h-11 rounded-lg border border-[#C9CDD4] px-3 text-[15px] focus:border-[#005AFF] focus:outline-none" placeholder="e.g. Garden office" />
        <BButton variant="primary" disabled={!custom?.trim()} onClick={() => { void setRoom(custom!.trim()); setCustom(null); }}>Save</BButton>
      </BSheet>
    </BPage>
  );
}
