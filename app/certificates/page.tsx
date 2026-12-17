"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/web/contexts/AuthContext";
import { fetchWithAuth } from "@/web/lib/fetchWithAuth";
import { CortecaLoading, CortecaPage } from "@/web/components/corteca/CortecaPage";
import { CortecaCard } from "@/web/components/corteca/CortecaCard";
import { Notice } from "@/web/components/corteca/Notice";
import { CertificatesTable, type CertRow } from "@/web/components/tables/CertificatesTable";

/** Installation certificates (Birth Cert): every home's certificate and its latest check-up. */
export default function CertificatesPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const [rows, setRows] = useState<CertRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetchWithAuth("/api/birthcert/certificates");
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? `Failed (${res.status})`);
      setRows(d.certificates);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); setRows([]); }
  }, []);
  useEffect(() => { if (isAuthenticated) void load(); }, [isAuthenticated, load]);

  if (isLoading || !isAuthenticated) return <CortecaLoading />;
  const q = query.trim().toLowerCase();
  const shown = (rows ?? []).filter((r) => !q || [r.id, r.networkId, r.summary?.address, r.summary?.technicianId].some((v) => v?.toLowerCase().includes(q)));
  const sealed = (rows ?? []).filter((r) => r.status === "sealed").length;

  return (
    <CortecaPage
      title="Installation certificates"
      meta={rows ? `${rows.length} homes · ${sealed} sealed · ${rows.length - sealed} in progress · create or check up a home with Birth Cert in the MCP visualizer` : "Loading…"}
    >
      {error && <Notice tone="error" title="Couldn't load the certificates">{error}</Notice>}
      <CortecaCard
        title="Certificates"
        info="One per home: the record made at install (photos, floor plans, WiFi walk test, customer signature), sealed with SHA-256. Check-ups walk the home again against it."
        actions={<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" aria-label="Search certificates" className="h-9 rounded-lg border border-neutral-300 px-3 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20" />}
      >
        {rows ? <CertificatesTable rows={shown} /> : <div className="flex justify-center p-8"><span className="h-7 w-7 animate-spin rounded-full border-2 border-neutral-200 border-t-blue-600" /></div>}
      </CortecaCard>
    </CortecaPage>
  );
}
