"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { fetchWithAuth } from "@/web/lib/fetchWithAuth";
import { CHANGED_EVENT, openBirthCert } from "@/web/lib/birthcert/openBirthCert";
import { StatusPill } from "@/web/components/corteca/StatusPill";
import type { CertRow } from "@/web/components/tables/CertificatesTable";

const cache = new Map<string, CertRow[]>();
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** Network summary row: this home's Birth Cert (state + Create / Continue / Check-up, opening the panel). */
export function NetworkCertificate({ gatewayMac }: { gatewayMac: string }) {
  const [rows, setRows] = useState<CertRow[] | null>(cache.get(gatewayMac) ?? null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async (force = false) => {
    if (!force && cache.has(gatewayMac)) { setRows(cache.get(gatewayMac)!); return; }
    setFailed(false);
    try {
      const r = await fetchWithAuth(`/api/birthcert/certificates?network=${encodeURIComponent(gatewayMac)}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      cache.set(gatewayMac, d.certificates);
      setRows(d.certificates);
    } catch { setFailed(true); }
  }, [gatewayMac]);

  useEffect(() => { setRows(cache.get(gatewayMac) ?? null); void load(); }, [gatewayMac, load]);
  useEffect(() => {
    const changed = (e: Event) => { if ((e as CustomEvent<{ network: string }>).detail.network === gatewayMac) void load(true); };
    window.addEventListener(CHANGED_EVENT, changed);
    return () => window.removeEventListener(CHANGED_EVENT, changed);
  }, [gatewayMac, load]);

  // The current certificate; a retired one alone means the home has none now.
  const c = rows?.find((r) => r.status !== "retired");
  const action = (label: string) => (
    <button type="button" onClick={() => openBirthCert(gatewayMac)} className="text-xs font-medium text-blue-600 hover:underline">{label}</button>
  );
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-xs text-neutral-500">Birth Cert</dt>
      <dd className="flex min-w-0 flex-wrap items-center justify-end gap-x-2 gap-y-1 text-right text-sm font-medium text-neutral-900">
        {failed ? <span className="text-xs font-normal text-neutral-500">Couldn&apos;t read</span>
          : !rows ? <span className="text-xs font-normal text-neutral-500">…</span>
          : !c ? <><span className="text-xs font-normal text-neutral-500">None</span>{action("Create")}</>
          : c.status === "draft" ? <><StatusPill tone="neutral">Install in progress</StatusPill>{action("Continue")}</>
          : (
            <>
              <Link href={`/certificates/${encodeURIComponent(c.id)}`} className="hover:underline">
                <StatusPill tone="info">Sealed{c.summary?.sealedAt ? ` ${day(c.summary.sealedAt)}` : ""}</StatusPill>
              </Link>
              {action(c.checkups?.[0]?.status === "draft" ? "Continue check-up" : "Check-up")}
            </>
          )}
      </dd>
    </div>
  );
}
