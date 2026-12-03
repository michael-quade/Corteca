"use client";

import { Hint } from "@/web/components/ui/Hint";
import { MGMT_COLOR, MGMT_META, MGMT_SOURCE_TEXT, type DeviceMgmtInfo, type MgmtKind } from "@/web/lib/managementType";
import { useNetworkManagement } from "@/web/lib/useNetworkManagement";

/** Colour square + "TR-369 / USP" / "Legacy Home Agent" with the explanation on hover. */
export function ManagementKind({ kind, note }: { kind: MgmtKind; note?: string }) {
  const text = [MGMT_META[kind].hint, note].filter(Boolean).join(". ");
  return (
    <Hint text={text}>
      {(id) => (
        <span aria-describedby={id} tabIndex={0} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: MGMT_COLOR[kind] }} aria-hidden />
          {MGMT_META[kind].label}
        </span>
      )}
    </Hint>
  );
}

const sourceNote = (d: DeviceMgmtInfo) =>
  [d.source && `Source: ${MGMT_SOURCE_TEXT[d.source]}`, d.endpointId && `USP endpoint ${d.endpointId}`].filter(Boolean).join(" · ");

/** The whole home's management type (summary drawer), "…" while loading. */
export function HomeManagement({ gatewayMac }: { gatewayMac: string }) {
  const m = useNetworkManagement(gatewayMac);
  if (m === undefined) return <span className="text-xs font-normal text-neutral-500">…</span>;
  if (m === null) return <span className="text-xs font-normal text-neutral-500">Couldn&apos;t read</span>;
  const note = [
    m.home.from === "devices" && "The gateway isn't labelled; taken from the home's other devices",
    m.home.mixed && "Devices in this home are managed in different ways — see each access point",
    sourceNote(m.gateway),
  ].filter(Boolean).join(". ");
  return (
    <span className="inline-flex flex-col items-end">
      <ManagementKind kind={m.home.kind} note={note} />
      {m.home.mixed && <span className="text-[11px] font-normal text-amber-700">mixed in this home</span>}
    </span>
  );
}

/** One access point's management type (AP panel row), or null until it's known. */
export function useApManagement(gatewayMac: string | undefined, apMac: string) {
  const m = useNetworkManagement(gatewayMac);
  const d = m?.devices[apMac.toUpperCase()];
  return d ? <ManagementKind kind={d.kind} note={sourceNote(d)} /> : null;
}
