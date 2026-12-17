"use client";

import { use } from "react";
import { useAuth } from "@/web/contexts/AuthContext";
import { CortecaLoading, CortecaPage } from "@/web/components/corteca/CortecaPage";
import { CortecaCard } from "@/web/components/corteca/CortecaCard";
import { Notice } from "@/web/components/corteca/Notice";
import { CheckupReport } from "@/web/components/birthcert/cert/CheckupReport";
import { useCheckupView } from "@/web/components/birthcert/operator/useCheckupView";

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

/** One past check-up: placement and coverage against the sealed install. */
export default function CheckupPage({ params }: { params: Promise<{ id: string; checkupId: string }> }) {
  const p = use(params);
  const id = decodeURIComponent(p.id);
  const { isAuthenticated, isLoading } = useAuth();
  const { data, error } = useCheckupView(id, decodeURIComponent(p.checkupId));
  if (isLoading || !isAuthenticated) return <CortecaLoading />;
  const ck = data?.checkup;
  return (
    <CortecaPage
      title={ck ? `Check-up ${when(ck.at)}` : "Check-up"}
      crumbs={[{ label: "Installation certificates", href: "/certificates" }, { label: id, href: `/certificates/${encodeURIComponent(id)}` }]}
      meta={ck ? `By ${ck.by} · compared with the install sealed ${data.install.sealedAt ? when(data.install.sealedAt) : ""} · gateway ${data.install.networkId}` : "Loading…"}
    >
      {error && <Notice tone="error" title="Couldn't load the check-up">{error}</Notice>}
      {ck && ck.status !== "done" && <Notice tone="info" title="Still in progress">This check-up hasn&apos;t been finished yet.</Notice>}
      {data && ck?.result && ck.record && (
        <CortecaCard title="Placement and coverage">
          <CheckupReport result={ck.result} install={data.install}
            today={{ floors: ck.record.floors, points: ck.record.points, devices: ck.record.devices, targetMbps: ck.record.targetMbps, site: ck.record.site }} />
        </CortecaCard>
      )}
      {ck?.record?.note && <CortecaCard title="Note"><p className="m-0 text-sm text-neutral-800">{ck.record.note}</p></CortecaCard>}
    </CortecaPage>
  );
}
