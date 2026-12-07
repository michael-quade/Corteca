"use client";

import "@xyflow/react/dist/style.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Background, BackgroundVariant, MiniMap, Panel, ReactFlow, ReactFlowProvider, useReactFlow,
  type Edge,
} from "@xyflow/react";
import { cn } from "@/web/lib/utils";
import { buildFlowGraph, clientBand, layoutFlowGraph, type FlowNode, type LayoutMode } from "@/web/lib/topologyFlow";
import {
  clientMatches, filtersActive, highlightFor,
  type ClientFilters, type Selection, type Viewport,
} from "@/web/lib/topologySelection";
import type { McpNetwork } from "@/web/lib/mcpNetwork";
import { edgeTypes, nodeTypes } from "./flowTypes";
import { clientOwner } from "@/web/lib/inferredSwitches";
import { TopologyLegend } from "./TopologyLegend";
import { ZoomControls } from "./ZoomControls";
import { useCanvasFit } from "./useDrawerFit";
import { TopologyToolbar } from "./TopologyToolbar";
import { NodeDetailPanel } from "./NodeDetailPanel";
import { NetworkSummaryDrawer } from "./NetworkSummaryDrawer";
import { SUMMARY_STACK_GAP, SUMMARY_STACK_H, useSummaryDrawer } from "./useSummaryDrawer";
import { TopologyUiContext, type TopologyUi } from "./TopologyContext";
import { useCanvasKeyboard } from "./useCanvasKeyboard";
import { CanvasOverlayContext, useCanvasOverlayState } from "./CanvasOverlay";
import { PANEL_GAP, useDetailPanel } from "./useDetailPanel";
import { usePanToSelection } from "./usePanToSelection";
import { flowClickHandlers } from "./flowClicks";
import { EventsDrawer } from "@/web/components/events/EventsDrawer";
import { EventsExpanded } from "@/web/components/events/EventsExpanded";
import { TdsEventsDrawer } from "@/web/components/tds-events/TdsEventsDrawer";
import { TdsEventsExpanded } from "@/web/components/tds-events/TdsEventsExpanded";

export interface TopologyCanvasProps {
  network: McpNetwork;
  selection: Selection | null;
  onSelect: (sel: Selection | null) => void;
  filters: ClientFilters;
  onFiltersChange: (f: ClientFilters) => void;
  layout: LayoutMode;
  onLayoutChange: (l: LayoutMode) => void;
  initialViewport: Viewport | null;
  onViewportChange: (v: Viewport) => void;
}

function Canvas(props: TopologyCanvasProps) {
  const { network, selection, onSelect, filters, onFiltersChange, layout, onLayoutChange, initialViewport, onViewportChange } = props;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const flowRef = useRef<HTMLDivElement>(null);
  const { getViewport } = useReactFlow();
  // View from just before the detail panel first pushed the diagram aside;
  // restored when the panel closes. Dropped if the user moves the view meanwhile.
  const restoreView = useRef<Viewport | null>(null);
  // View when the latest pan/drag gesture began: React Flow reports a pane click
  // at the end of a drag, which must not close the detail panel.
  const gestureStart = useRef<Viewport | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [nodes, setNodes] = useState<FlowNode[] | null>(null);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [fullscreen, setFullscreen] = useState(false);
  const lastLayoutMode = useRef(layout);
  // Fits keep clear of an open events drawer; a view the user moved survives later data.
  const forgetRestore = useCallback(() => { restoreView.current = null; }, []);
  // Network summary + Home QoE drawers, top right (rows over the detail panel while something is selected).
  const summaryToggled = useRef(() => {});
  const onSummaryToggle = useCallback(() => summaryToggled.current(), []);
  const summary = useSummaryDrawer(selection, onSummaryToggle);
  const summaryClear = !selection && summary.open ? PANEL_GAP + summary.width : null;
  const { options: fitOptions, fitRef, userMoved } = useCanvasFit(flowRef, nodes != null, forgetRestore, summaryClear);
  // Opening / folding / resizing the drawers by hand refits beside them (like the events drawers).
  summaryToggled.current = () => requestAnimationFrame(() => fitRef.current(400));
  const lastNetwork = useRef<McpNetwork | null>(null);
  const selectionRef = useRef(selection);
  selectionRef.current = selection;
  // The detail panel's width (resizable, shared by every kind) and expanded state.
  const panel = useDetailPanel(flowRef, !!selection);
  const panelW = panel.width + 2 * PANEL_GAP; // kept clear when panning to a node

  const toggleCluster = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  // A client selected from outside the graph may sit in a collapsed "+N" section.
  useEffect(() => {
    if (selection?.kind !== "client") return;
    const m = network.members.find((x) => x.id === selection.id);
    const owner = m && clientOwner(network, m);
    if (!owner) return;
    const section = `${owner}:${clientBand(m)}`;
    setExpanded((prev) => (prev.has(section) ? prev : new Set(prev).add(section)));
  }, [selection, network]);

  const graph = useMemo(
    () => buildFlowGraph(network, expanded, toggleCluster, layout),
    [network, expanded, toggleCluster, layout]
  );

  useEffect(() => {
    let cancelled = false;
    layoutFlowGraph(graph.nodes, graph.edges, layout).then((laidOut) => {
      if (cancelled) return;
      setNodes(laidOut.nodes);
      setEdges(laidOut.edges);
      // First view: ReactFlow's fitView/defaultViewport props. Refit on a layout switch, and on new
      // network data (e.g. a switch with 13 wired clients once gateway ports arrive) unless the
      // user moved the view or something is selected; expanding a "+N" section doesn't refit.
      const layoutChanged = lastLayoutMode.current !== layout;
      const dataChanged = lastNetwork.current != null && lastNetwork.current !== network;
      if (layoutChanged || (dataChanged && !userMoved.current && !selectionRef.current)) {
        requestAnimationFrame(() => fitRef.current(layoutChanged ? 400 : 300));
      }
      lastLayoutMode.current = layout;
      lastNetwork.current = network;
    });
    return () => { cancelled = true; };
  }, [graph, layout, network]);

  const highlight = useMemo(() => highlightFor(network, selection), [network, selection]);

  const visibleClients = useMemo(() => {
    if (!filtersActive(filters)) return null;
    return new Set(network.members.filter((m) => m.connected && clientMatches(m, filters, network)).map((m) => m.id));
  }, [network, filters]);

  const ui: TopologyUi = useMemo(() => ({
    selection, highlight, filters, layout, select: onSelect,
    clientVisible: (id) => !visibleClients || visibleClients.has(id),
  }), [selection, highlight, filters, layout, onSelect, visibleClients]);

  const styledNodes = useMemo(
    () => nodes?.map((n) => ({ ...n, className: highlight && !highlight.nodes.has(n.id) ? "opacity-30" : undefined })) ?? null,
    [nodes, highlight]
  );
  const styledEdges = useMemo(
    // Backhaul and switch-uplink edges style and dim themselves; only client-card connectors get this.
    () => edges.map((e) => (e.type !== "route" ? e : {
      ...e, className: cn("cluster-edge", highlight && !highlight.edges.has(e.id) && "opacity-25"),
    })),
    [edges, highlight]
  );

  // Slide a hidden selection just clear of the detail panel, follow the panel when it is
  // resized, and restore the view when it closes.
  usePanToSelection({ flowRef, restoreView, network, selection, nodes, panelW, panelExpanded: panel.expanded });

  useEffect(() => {
    const onChange = () => {
      restoreView.current = null;
      setFullscreen(document.fullscreenElement === wrapperRef.current);
      requestAnimationFrame(() => fitRef.current(300));
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void wrapperRef.current?.requestFullscreen();
  }

  // Arrow keys step through devices, Esc clears; clicks keep focus on the canvas.
  const keyboard = useCanvasKeyboard(wrapperRef, network, selection, onSelect);
  // The gateway's expanded location map, drawn over the diagram; it handles its own keys.
  const overlay = useCanvasOverlayState(panel.expanded ? null : panelW - 3);

  return (
    <TopologyUiContext.Provider value={ui}>
      <CanvasOverlayContext.Provider value={overlay.value}>
      <div
        ref={wrapperRef}
        tabIndex={0}
        onKeyDown={(e) => { if (!overlay.value.open) keyboard.onKeyDown(e); }}
        onClick={keyboard.onClick}
        aria-label="Network topology. Arrow keys move between devices, Escape clears the selection."
        className={cn(
          "flex flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500",
          fullscreen ? "h-screen w-screen rounded-none" : "h-[calc(100vh-11.5rem)] min-h-[520px]"
        )}
      >
        <TopologyToolbar
          network={network}
          filters={filters}
          onFiltersChange={onFiltersChange}
          matchCount={visibleClients?.size ?? 0}
          layout={layout}
          onLayoutChange={onLayoutChange}
          onSelect={onSelect}
          fullscreen={fullscreen}
          onToggleFullscreen={toggleFullscreen}
        />
        <div
          ref={flowRef}
          className={cn(
            "relative flex-1",
            // Smooth re-layout and dimming.
            "[&_.react-flow__node]:transition-[transform,opacity] [&_.react-flow__node]:duration-500 motion-reduce:[&_.react-flow__node]:transition-none",
            "[&_.cluster-edge]:transition-opacity [&_.cluster-edge_path]:!stroke-neutral-500"
          )}
        >
          {!styledNodes ? (
            <div className="flex h-full items-center justify-center">
              <span className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-300 border-t-violet-600" />
            </div>
          ) : (
            <ReactFlow
              nodes={styledNodes}
              edges={styledEdges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              nodesDraggable={false}
              nodesConnectable={false}
              elementsSelectable={false}
              // Registering click handlers also keeps React Flow from turning off
              // pointer events on non-selectable nodes/edges (pills, "+N", labels).
              {...flowClickHandlers(selection, onSelect)}
              onPaneClick={() => {
                const s0 = gestureStart.current, v = getViewport();
                gestureStart.current = null;
                if (s0 && (s0.x !== v.x || s0.y !== v.y || s0.zoom !== v.zoom)) return; // it was a drag
                onSelect(null);
              }}
              fitView={!initialViewport}
              fitViewOptions={fitOptions}
              defaultViewport={initialViewport ?? undefined}
              // A user pan/zoom (event present; programmatic moves have none) keeps their view.
              onMoveStart={(event, v) => {
                if (!event) return;
                gestureStart.current = v;
              }}
              onMoveEnd={(event, v) => {
                // Only a gesture that actually moved the view keeps the user's position.
                const s0 = gestureStart.current;
                if (event && s0 && (s0.x !== v.x || s0.y !== v.y || s0.zoom !== v.zoom)) { restoreView.current = null; userMoved.current = true; }
                onViewportChange(v);
              }}
              minZoom={0.15}
              maxZoom={2.5}
            >
              <Background variant={BackgroundVariant.Dots} gap={20} size={1} className="!bg-neutral-50" />
              {!selection && (
                <MiniMap
                  position="bottom-right"
                  pannable
                  zoomable
                  // MiniMap sets fill inline, so a Tailwind class can't override it.
                  nodeColor={(n) => (n.type === "ap" ? "rgb(99 102 241)" : "rgb(212 212 212)")}
                  className="!rounded-lg !border !border-neutral-200" style={summaryClear ? { marginRight: summaryClear + PANEL_GAP } : undefined}
                />
              )}
              {/* Full height, so the events drawer under the legend can fill the rest of the left side. */}
              <Panel position="top-left" className="!bottom-0 !pointer-events-none flex flex-col items-start gap-2">
                <div className="pointer-events-auto flex items-start gap-2">
                  <TopologyLegend onFit={() => fitRef.current(300)} />
                </div>
                <EventsDrawer />
                <TdsEventsDrawer />
              </Panel>
            </ReactFlow>
          )}
          <EventsExpanded />
          <TdsEventsExpanded />
          <div ref={overlay.setTarget} />
          {selection && (
            <NodeDetailPanel
              network={network} selection={selection} onSelect={onSelect} onClose={() => onSelect(null)} panel={panel}
              top={PANEL_GAP + SUMMARY_STACK_H + SUMMARY_STACK_GAP}
            />
          )}
          {/* Under an expanded panel / events view (z-20), over the detail panel when opened from its row. */}
          {!panel.expanded && (
            <NetworkSummaryDrawer
              network={network}
              state={summary}
              panel={panel}
              filters={filters}
              onFiltersChange={onFiltersChange} onSelect={onSelect}
            />
          )}
        </div>
      </div>
      </CanvasOverlayContext.Provider>
    </TopologyUiContext.Provider>
  );
}

export function TopologyCanvas(props: TopologyCanvasProps) {
  return (
    <ReactFlowProvider>
      {/* Keyed by network so expansion state resets when a different network loads. */}
      <Canvas key={props.network.topology.rootDeviceId} {...props} />
    </ReactFlowProvider>
  );
}
