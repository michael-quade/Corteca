"use client";

import { use, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/web/contexts/AuthContext";
import { CortecaLoading } from "@/web/components/corteca/CortecaPage";
import { CertificateDocument } from "@/web/components/birthcert/cert/CertificateDocument";
import { useCertificate } from "@/web/components/birthcert/operator/useCertificate";

/** The certificate alone, for the operator's Print / Save as PDF (opens the print dialog). */
export default function CertificatePrintPage({ params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent(use(params).id);
  const rev = Number(useSearchParams().get("rev")) || null;
  const { isAuthenticated, isLoading } = useAuth();
  const { data, error } = useCertificate(id, rev);
  const view = data?.view;
  useEffect(() => { if (view) { const t = setTimeout(() => window.print(), 800); return () => clearTimeout(t); } }, [view]);
  if (isLoading || !isAuthenticated) return <CortecaLoading />;
  if (error) return <p className="p-6 text-sm text-red-700">{error}</p>;
  if (!view) return <CortecaLoading />;
  const base = `/api/birthcert/certificates/${encodeURIComponent(id)}/files/`;
  return (
    <div className="relative z-0 min-h-screen bg-white py-4 print:py-0">
      <CertificateDocument view={view} fileUrl={(p) => `${base}${p}?rev=${view.manifest.revision}`} audience="homeowner" />
    </div>
  );
}
