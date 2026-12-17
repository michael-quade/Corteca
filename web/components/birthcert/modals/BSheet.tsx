"use client";

import * as Dialog from "@radix-ui/react-dialog";
import type { ReactNode } from "react";

/** Bottom sheet for the technician's phone screens (option B), on Radix Dialog. */
export function BSheet({ open, onClose, title, children, description }: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[#001135]/40" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[85dvh] w-full max-w-[480px] flex-col gap-3 overflow-y-auto rounded-t-2xl bg-white px-6 pb-6 pt-3 text-[#12141A] shadow-2xl">
          <span className="mx-auto h-1 w-10 rounded-full bg-[#DADDE3]" aria-hidden />
          <Dialog.Title className="m-0 text-lg font-bold">{title}</Dialog.Title>
          {description ? <Dialog.Description className="m-0 text-sm text-[#5B6270]">{description}</Dialog.Description> : <Dialog.Description className="sr-only">{title}</Dialog.Description>}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
