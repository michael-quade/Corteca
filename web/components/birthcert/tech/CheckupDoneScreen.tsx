"use client";

import { useEffect, useState } from "react";
import { CheckupReport } from "../cert/CheckupReport";
import { useCheckupView } from "../operator/useCheckupView";
import { BButton, BPage } from "./ui";

/** End of a check-up: the report against the install (saved; not sealed). */
export function CheckupDoneScreen({ certId, onDone }: { certId: string; onDone: () => void }) {
  const [checkupId, setCheckupId] = useState<string | null>(null);
  useEffect(() => { setCheckupId(new URLSearchParams(window.location.search).get("checkup")); }, []);
  const { data, error } = useCheckupView(certId, checkupId);
  const ck = data?.checkup;
  return (
    <BPage title="Check-up saved" sub={ck?.finishedAt ? new Date(ck.finishedAt).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "Comparing with the install…"}
      foot={<BButton variant="primary" onClick={onDone}>Done</BButton>}>
      {error && <p className="m-0 text-sm text-red-700">{error}</p>}
      {!data && !error && <div className="flex justify-center py-10"><span className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-200 border-t-[#005AFF]" /></div>}
      {data && ck?.result && ck.record && (
        <CheckupReport result={ck.result} install={data.install}
          today={{ floors: ck.record.floors, points: ck.record.points, devices: ck.record.devices, targetMbps: ck.record.targetMbps, site: ck.record.site }} />
      )}
    </BPage>
  );
}
