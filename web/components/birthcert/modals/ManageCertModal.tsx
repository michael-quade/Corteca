"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Notice } from "@/web/components/corteca/Notice";
import { MANAGE_TEXT } from "../manageApi";
import { MANAGE_TITLE, useManageAction, type ManageAction } from "../useManageAction";

/** Desktop dialog (Corteca style) to discard an install / check-up or retire a certificate. */
export function ManageCertModal({ action, onClose, onDone }: { action: ManageAction | null; onClose: () => void; onDone: () => void }) {
  const m = useManageAction(action, onDone);
  return (
    <Dialog.Root open={!!action} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex w-full max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl bg-white p-6 shadow-xl">
          <Dialog.Title className="text-lg font-semibold text-neutral-900">{MANAGE_TITLE[m.kind]}</Dialog.Title>
          <Dialog.Description className="text-sm text-neutral-700">{MANAGE_TEXT[m.text]}</Dialog.Description>
          {m.kind === "retire" && (
            <label className="flex flex-col gap-1.5 text-sm text-neutral-700">
              Why is it being retired?
              <textarea
                value={m.reason} onChange={(e) => m.setReason(e.target.value)} rows={3} maxLength={300}
                placeholder="E.g. gateway replaced, new customer"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
              />
            </label>
          )}
          {m.heldText && <Notice tone="info" title="Someone has this open">{m.heldText}</Notice>}
          {m.error && <Notice tone="error" title="Couldn't do that">{m.error}</Notice>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100">Cancel</button>
            <button
              type="button" disabled={m.busy || !m.ready} onClick={() => void m.run()}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >{m.goLabel}</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
