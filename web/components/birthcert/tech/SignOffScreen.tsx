"use client";

import { useCallback, useState } from "react";
import { SIGNOFF_ACKS } from "@/web/lib/birthcert/types";
import type { ScreenProps } from "./screen.types";
import { SignaturePad } from "./SignaturePad";
import { BButton, BNote, BPage } from "./ui";

export interface SealedInfo { certificateId: string; revision: number; seal: string; sealedAt: string }

/** B9 · Customer sign-off: confirmations, name, signature, then seal. */
export function SignOffScreen({ inst, onBack, onHelp, onPhotos, onSealed }: ScreenProps & { onPhotos: () => void; onSealed: (m: SealedInfo) => void }) {
  const rec = inst.record!;
  const sum = inst.summary!;
  const [acks, setAcks] = useState([false, false, false]);
  const [name, setName] = useState("");
  const [sig, setSig] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const onSig = useCallback((png: string | null) => setSig(png), []);
  const mins = rec.startedAt ? Math.round((Date.now() - Date.parse(rec.startedAt)) / 60000) : 0;
  const dur = mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h ${mins % 60} min`;

  const seal = async () => {
    setBusy(true);
    try {
      const d = await inst.call<{ manifest: SealedInfo }>("POST", "/api/install/seal", { acks, customerName: name, signature: sig });
      onSealed(d.manifest);
    } catch { setBusy(false); }
  };

  return (
    <BPage
      onBack={busy ? undefined : onBack} onHelp={onHelp}
      title="Customer sign-off"
      sub="Hand the phone to the customer to confirm and sign."
      foot={<>
        <BButton variant="primary" disabled={!acks[0] || !acks[1] || !sig || busy} onClick={seal}>{busy ? "Sealing…" : "Seal certificate"}</BButton>
        <span className="text-center text-xs text-[#5B6270]">After sealing, any change is saved as a new dated revision.</span>
      </>}
    >
      <div className="flex justify-between rounded-[10px] bg-[#F1F3F6] px-3 py-2.5 text-[13px] text-[#5B6270]">
        <span>Coverage <b className="text-[#12141A]">{sum.roomsPass} of {sum.roomsTested} rooms</b></span>
        <span>Photos <b className="text-[#12141A]">{sum.photosTaken}</b></span>
      </div>
      {sum.photosMissing.length > 0 && (
        <BNote tone="warn">{sum.photosMissing.length} required photo(s) missing: {sum.photosMissing.join(", ")}. <button type="button" className="font-semibold underline" onClick={onPhotos}>Take them now</button></BNote>
      )}
      {sum.roomsTested < sum.roomsTotal && <BNote>{sum.roomsTotal - sum.roomsTested} room(s) not tested; they show as “Not tested”.</BNote>}
      {rec.note && <div className="rounded-[10px] bg-[#FFF8EE] px-3 py-2.5 text-[13px] text-amber-900"><b>Note on record:</b> {rec.note}</div>}
      <fieldset className="m-0 flex flex-col divide-y divide-[#DADDE3] overflow-hidden rounded-xl border border-[#DADDE3] p-0">
        <legend className="sr-only">Customer confirms</legend>
        {SIGNOFF_ACKS.map((text, i) => (
          <label key={i} className="flex items-start gap-3 px-4 py-3 text-sm leading-snug">
            <input type="checkbox" checked={acks[i]} onChange={(e) => setAcks((a) => a.map((v, j) => (j === i ? e.target.checked : v)))} className="mt-0.5 h-[22px] w-[22px] flex-shrink-0 accent-[#005AFF]" />
            <span>{text}{i < 2 && <span className="text-[#5B6270]"> (required)</span>}</span>
          </label>
        ))}
      </fieldset>
      {!acks[2] && rec.photos.length > 0 && <BNote tone="warn">Without the third box, the photos are removed before sealing.</BNote>}
      <label className="flex flex-col gap-1">
        <span className="text-[13px] font-semibold">Customer name <span className="font-normal text-[#5B6270]">(optional)</span></span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="off" className="h-11 rounded-lg border border-[#C9CDD4] px-3 text-[15px] focus:border-[#005AFF] focus:outline-none" />
      </label>
      <SignaturePad onChange={onSig} />
      <span className="text-xs text-[#5B6270]">Technician {rec.technicianId} · {sum.floorsTested} of {rec.floors.length} floors tested · {dur} on site</span>
    </BPage>
  );
}
