"use client";

import type { SealedInfo } from "./SignOffScreen";
import { BButton, BPage, Placeholder } from "./ui";

/** B10 · Certificate sealed. It is kept with the home; later visits offer a check-up. */
export function SealedScreen({ sealed, onDone }: { sealed: SealedInfo; onDone: () => void }) {
  const at = new Date(sealed.sealedAt).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  return (
    <BPage title="Certificate sealed!" sub={`${sealed.certificateId} · ${at}`} foot={<BButton variant="primary" onClick={onDone}>Done</BButton>}>
      <Placeholder kind="Sealed" />
      <div className="flex flex-col gap-1 rounded-xl border border-[#DADDE3] px-4 py-3.5 text-sm">
        <span className="font-semibold">Saved with the home</span>
        <span className="text-[13px] text-[#5B6270]">The certificate is stored with this home in your provider&apos;s system and can&apos;t be changed. Anyone signed in can open it, and run a check-up of device placement and coverage against it.</span>
        <span className="mt-1 break-all font-mono text-[11px] text-[#5B6270]">SHA-256 {sealed.seal}</span>
      </div>
    </BPage>
  );
}
