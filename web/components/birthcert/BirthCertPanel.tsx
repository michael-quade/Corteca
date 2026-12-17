"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState } from "react";
import { CHANGED_EVENT, OPEN_EVENT } from "@/web/lib/birthcert/openBirthCert";

/**
 * Birth Cert on a computer: the phone-sized flow (/install?network=…&embed=1) in a panel over the
 * MCP visualizer, opened from the top bar or the Network summary. Closing it returns to the diagram;
 * the work is saved as it goes, so it can be continued later (here or on a phone).
 */
export function BirthCertPanel() {
  const [network, setNetwork] = useState<string | null>(null);
  useEffect(() => {
    const open = (e: Event) => setNetwork((e as CustomEvent<{ network: string }>).detail.network);
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, []);
  const close = () => {
    if (network) window.dispatchEvent(new CustomEvent(CHANGED_EVENT, { detail: { network } }));
    setNetwork(null);
  };
  return (
    <Dialog.Root open={!!network} onOpenChange={(o) => { if (!o) close(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content className="fixed right-4 top-4 z-50 flex h-[calc(100vh-2rem)] w-[min(440px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl focus:outline-none" aria-describedby={undefined}>
          <div className="flex items-center gap-2 border-b border-neutral-200 px-4 py-2.5">
            <Dialog.Title className="m-0 flex-1 text-sm font-semibold text-neutral-900">Birth Cert · {network}</Dialog.Title>
            <Dialog.Close className="rounded-md p-1 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900" aria-label="Close Birth Cert">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
            </Dialog.Close>
          </div>
          {network && <iframe title="Birth Cert" src={`/install?network=${encodeURIComponent(network)}&embed=1`} className="min-h-0 w-full flex-1 border-0" allow="camera; geolocation" />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
