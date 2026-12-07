"use client";

import { useMemo } from "react";
import { cn } from "@/web/lib/utils";
import type { McpNetwork } from "@/web/lib/mcpNetwork";
import { summariseNetwork } from "@/web/lib/networkSummary";
import { computeQoe } from "@/web/lib/qoeScore";
import type { ClientFilters, Selection } from "@/web/lib/topologySelection";
import { useEvents } from "@/web/components/events/EventsContext";
import { useAirtimeSamples } from "@/web/lib/useAirtimeSamples";
import { NetworkSummaryBody } from "./NetworkSummaryBody";
import { QoeHeadline, QoeSummary } from "./QoeSummary";
import { SummaryFoldCard } from "./SummaryFoldCard";
import { ResizeGrip, useResizeDrag } from "@/web/components/ui/ResizeGrip";
import { PANEL_GAP, PANEL_MIN, type DetailPanelState } from "./useDetailPanel";
import { QOE_ROW_H, SUMMARY_ROW_H, SUMMARY_STACK_GAP, SUMMARY_W, type SummaryDrawerState } from "./useSummaryDrawer";

// An open Network summary keeps this much while the open QoE drawer takes the rest of the height.
const SUMMARY_OPEN_MIN = 190;

const SummaryIcon = () => (
  <svg className="flex-shrink-0 text-blue-600" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 9h10M7 13h6M7 17h8" />
  </svg>
);

/**
 * Network summary and, below it, the Home QoE drawer, top right of the diagram under the toolbar
 * (see useSummaryDrawer for when each opens and folds). Folded, the summary is a one-line row and
 * the QoE drawer a row with the score; with a detail panel open the rows take the panel's width
 * and the panel sits below them.
 */
export function NetworkSummaryDrawer({ network, state, panel, filters, onFiltersChange, onSelect }: {
  network: McpNetwork;
  state: SummaryDrawerState;
  /** The detail panel: with something selected the drawers take (and resize) its width. */
  panel: DetailPanelState;
  filters: ClientFilters;
  onFiltersChange: (f: ClientFilters) => void;
  /** Selects the device / link behind a QoE reason. */
  onSelect: (s: Selection) => void;
}) {
  const summary = useMemo(() => summariseNetwork(network), [network]);
  const ev = useEvents();
  const load = ev?.load;
  const items = ev?.items;
  const now = ev?.now;
  const clientHistory = ev?.clientHistory;
  const gatewayMac = network.aps.find((a) => a.role === "root")?.mac ?? null;
  const airtime = useAirtimeSamples(gatewayMac, network.capturedAt ?? "no-time");
  const qoe = useMemo(() => computeQoe({
    network,
    events: load === "ready" ? items ?? [] : null,
    eventsState: load === "ready" ? "ready" : load === "error" ? "error" : "loading",
    airtime,
    clientHistory: clientHistory ?? { status: "error", members: null },
    now: now ?? Date.now(),
  }), [network, load, items, now, airtime, clientHistory]);
  const { open, overPanel, selected } = state;
  // The grip resizes the drawers, or with something selected the detail panel they line up with.
  const resize = useResizeDrag({
    side: "left",
    width: selected ? panel.width : state.width,
    min: selected ? PANEL_MIN : SUMMARY_W,
    max: panel.max,
    onCommit: selected ? panel.setWidth : state.setWidth,
  });
  const width = resize.width;
  // Full height: the minimap moves left of the open drawers.
  const maxHeight = open ? `calc(100% - ${2 * PANEL_GAP}px)` : undefined;
  const line = `${summary.aps.total} AP${summary.aps.total === 1 ? "" : "s"} · ${summary.clients.total} client${summary.clients.total === 1 ? "" : "s"}`;

  return (
    <div
      style={{ top: PANEL_GAP, right: PANEL_GAP, width, maxHeight, gap: SUMMARY_STACK_GAP }}
      className={cn("absolute flex max-w-[calc(100%-1.5rem)] flex-col", overPanel ? "z-[15]" : "z-10")}
    >
      <SummaryFoldCard
        label="Network summary" open={state.summary.open} onToggle={state.summary.toggle} rowHeight={SUMMARY_ROW_H}
        shrink={4} openMinHeight={state.qoe.open ? SUMMARY_OPEN_MIN : undefined}
        row={<>
          <SummaryIcon />
          <span className="text-sm font-semibold text-neutral-900">Network summary</span>
          <span className="min-w-0 flex-1 truncate text-xs text-neutral-500">{!state.summary.open && `· ${line}`}</span>
        </>}
      >
        <NetworkSummaryBody summary={summary} capturedAt={network.capturedAt} apMacs={network.aps.map((a) => a.mac)} filters={filters} onFiltersChange={onFiltersChange} />
      </SummaryFoldCard>
      <SummaryFoldCard label="Home QoE" open={state.qoe.open} onToggle={state.qoe.toggle} rowHeight={QOE_ROW_H} row={<QoeHeadline qoe={qoe} />}>
        <div className="px-3.5 pb-3.5 pt-1"><QoeSummary qoe={qoe} onSelect={onSelect} /></div>
      </SummaryFoldCard>
      <ResizeGrip
        side="left" label={selected ? "Drag to resize the details panel" : "Drag to resize the network summary"} {...resize}
        onReset={() => (selected ? panel.setWidth(PANEL_MIN) : state.setWidth(SUMMARY_W))}
      />
    </div>
  );
}
