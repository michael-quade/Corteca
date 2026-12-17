"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/web/contexts/AuthContext";
import { CortecaLoading, CortecaPage } from "@/web/components/corteca/CortecaPage";
import { CortecaCard } from "@/web/components/corteca/CortecaCard";
import { Notice } from "@/web/components/corteca/Notice";
import { OutlineButton } from "@/web/components/corteca/OutlineButton";
import { StatusPill } from "@/web/components/corteca/StatusPill";
import { CertificateDocument } from "@/web/components/birthcert/cert/CertificateDocument";
import { AuditCard } from "@/web/components/birthcert/operator/AuditCard";
import { CheckupsCard } from "@/web/components/birthcert/operator/CheckupsCard";
import { DraftCard } from "@/web/components/birthcert/operator/DraftCard";
import { PhotosCard } from "@/web/components/birthcert/operator/PhotosCard";
import { RevisionsCard } from "@/web/components/birthcert/operator/RevisionsCard";
import { certAction, useCertificate } from "@/web/components/birthcert/operator/useCertificate";
import { ManageCertModal } from "@/web/components/birthcert/modals/ManageCertModal";
import type { ManageAction } from "@/web/components/birthcert/useManageAction";
import { lockIsLive } from "@/web/lib/birthcert/workShared";

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

/**
 * One home's installation certificate: seal check, the certificate, check-ups, photos, audit log.
 * Discard an install in progress or a check-up in progress; retire a sealed certificate.
 */
export default function CertificatePage({ params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent(use(params).id);
  const { isAuthenticated, isLoading } = useAuth();
  const [rev, setRev] = useState<number | null>(null);
  const { data, error, reload } = useCertificate(id, rev);
  const [actionError, setActionError] = useState<string | null>(null);
  const [folded, setFolded] = useState({ audit: true, photos: true });
  const [manage, setManage] = useState<ManageAction | null>(null);
  const router = useRouter();

  if (isLoading || !isAuthenticated) return <CortecaLoading />;
  const base = `/api/birthcert/certificates/${encodeURIComponent(id)}`;
  const c = data?.cert;
  const view = data?.view ?? null;
  const shownRev = view?.manifest.revision;
  const fileUrl = (path: string) => `${base}/files/${path}${shownRev ? `?rev=${shownRev}` : ""}`;
  const deletePhoto = async (pid: string) => {
    setActionError(null);
    try { await certAction("DELETE", `${base}/photos/${pid}`); await reload(); } catch (e) { setActionError(e instanceof Error ? e.message : String(e)); }
  };

  return (
    <CortecaPage
      title={id}
      crumbs={[{ label: "Installation certificates", href: "/certificates" }]}
      meta={c ? <>Gateway <a className="font-medium text-blue-600" href={`/mcp-network-visualizer?network=${c.networkId}`}>{c.networkId}</a> · started by {c.createdBy}</> : "Loading…"}
      actions={c && (
        <div className="flex gap-2">
          {c.status === "draft" && <OutlineButton onClick={() => setManage({ kind: "install", certId: id })}>Discard install</OutlineButton>}
          {c.status === "sealed" && <OutlineButton onClick={() => setManage({ kind: "retire", certId: id })}>Retire…</OutlineButton>}
          {view && <OutlineButton onClick={() => window.open(`/certificates/${encodeURIComponent(id)}/print${shownRev ? `?rev=${shownRev}` : ""}`, "_blank")}>Print / PDF</OutlineButton>}
        </div>
      )}
    >
      {(error || actionError) && <Notice tone="error" title="Something went wrong" onClose={actionError ? () => setActionError(null) : undefined}>{error ?? actionError}</Notice>}
      {!data && !error && <div className="flex justify-center p-10"><span className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-200 border-t-blue-600" /></div>}
      {data && c && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {c.status === "retired" ? <StatusPill tone="neutral">Retired</StatusPill> : c.status === "sealed" ? <StatusPill tone="info">Sealed</StatusPill> : <StatusPill tone="neutral">{lockIsLive(c.lock) ? `Install in progress · ${c.lock.by} has it open` : "Install in progress"}</StatusPill>}
            {view && <StatusPill tone={view.verification.valid ? "good" : "poor"}>{view.verification.valid ? "Seal checked" : "Seal check failed"}</StatusPill>}
          </div>
          {c.retired && (
            <Notice tone="info" title={`Retired ${when(c.retired.at)} by ${c.retired.by}`}>
              {c.retired.reason.replace(/[.\s]+$/, "")}. The sealed certificate and its check-ups below are kept as they were; the home can have a newer Birth Cert.
            </Notice>
          )}
          {data.draft && <DraftCard record={data.draft.record} summary={data.draft.summary} />}
          {view && (
            <>
              <CheckupsCard certId={id} rows={data.checkups} onDiscard={c.status === "sealed" ? (ck) => setManage({ kind: "checkup", certId: id, checkupId: ck }) : undefined} />
              <CortecaCard title="Certificate">
                <CertificateDocument view={view} fileUrl={fileUrl} audience="operator" />
              </CortecaCard>
              <RevisionsCard view={view} onPick={(r) => setRev(r)} />
              <PhotosCard
                record={view.record} deleted={view.deletedPhotos} fileUrl={fileUrl}
                folded={folded.photos} onToggleFold={() => setFolded((f) => ({ ...f, photos: !f.photos }))}
                onDelete={(pid) => void deletePhoto(pid)}
              />
            </>
          )}
          <AuditCard rows={data.audit} folded={folded.audit} onToggleFold={() => setFolded((f) => ({ ...f, audit: !f.audit }))} />
        </>
      )}
      <ManageCertModal
        action={manage} onClose={() => setManage(null)}
        onDone={() => { const discarded = manage?.kind === "install"; setManage(null); if (discarded) router.push("/certificates"); else void reload(); }}
      />
    </CortecaPage>
  );
}
