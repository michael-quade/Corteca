"use client";

import { BSheet } from "../modals/BSheet";
import { MANAGE_TEXT } from "../manageApi";
import { MANAGE_TITLE, useManageAction, type ManageAction } from "../useManageAction";
import { BButton, BNote } from "./ui";

export type { ManageAction } from "../useManageAction";

/**
 * Phone sheet (option B) to discard an unsealed install or an unfinished check-up, or retire a
 * sealed certificate (asks why). Someone else having it open → named, with "… anyway".
 */
export function ManageSheet({ action, onClose, onDone }: { action: ManageAction | null; onClose: () => void; onDone: () => void }) {
  const m = useManageAction(action, onDone);
  return (
    <BSheet open={!!action} onClose={onClose} title={MANAGE_TITLE[m.kind]} description={MANAGE_TEXT[m.text]}>
      {m.kind === "retire" && (
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Why is it being retired?
          <textarea
            value={m.reason} onChange={(e) => m.setReason(e.target.value)} rows={3} maxLength={300}
            placeholder="E.g. gateway replaced, new customer"
            className="rounded-[10px] border border-[#DADDE3] px-3 py-2 text-[15px] font-normal outline-none focus:border-[#005AFF]"
          />
        </label>
      )}
      {m.heldText && <BNote tone="warn">{m.heldText}</BNote>}
      {m.error && <BNote tone="warn">{m.error}</BNote>}
      <BButton variant="danger" disabled={m.busy || !m.ready} onClick={() => void m.run()}>{m.goLabel}</BButton>
      <BButton onClick={onClose}>Cancel</BButton>
    </BSheet>
  );
}
