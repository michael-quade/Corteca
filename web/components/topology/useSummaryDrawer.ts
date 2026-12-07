"use client";

import { useCallback, useEffect, useState } from "react";
import type { Selection } from "@/web/lib/topologySelection";

/** Network summary / Home QoE drawer width while nothing is selected. */
export const SUMMARY_W = 300;
/** Height of the Network summary's one-line folded row. */
export const SUMMARY_ROW_H = 38;
/** Height of the Home QoE drawer's folded row (score ring + a line about it). */
export const QOE_ROW_H = 50;
/** Gap between the two drawers (and above the detail panel). */
export const SUMMARY_STACK_GAP = 8;
/** Both folded rows stacked: the detail panel opens below them. */
export const SUMMARY_STACK_H = SUMMARY_ROW_H + SUMMARY_STACK_GAP + QOE_ROW_H;

const QOE_KEY = "corteca.qoeDrawer.v1";
const WIDTH_KEY = "corteca.summaryDrawer.v1";

export interface FoldState {
  /** Drawn open (otherwise its folded row). */
  open: boolean;
  /** Open over the detail panel (the user clicked the row while something is selected). */
  overPanel: boolean;
  /** Row click / fold arrow. */
  toggle: () => void;
}

export interface SummaryDrawerState {
  summary: FoldState;
  qoe: FoldState;
  /** Either drawer is open. */
  open: boolean;
  /** Either drawer is open over the detail panel. */
  overPanel: boolean;
  /** Something is selected (the drawers then take the detail panel's width). */
  selected: boolean;
  /** Their width while nothing is selected (resizable, remembered; at least SUMMARY_W). */
  width: number;
  setWidth: (w: number) => void;
}

function readWidth(): number {
  try {
    const v = Number(JSON.parse(window.localStorage.getItem(WIDTH_KEY) ?? "null")?.width);
    if (v >= SUMMARY_W) return v;
  } catch { /* no storage */ }
  return SUMMARY_W;
}

function readQoeOpen(): boolean {
  try { return typeof window !== "undefined" && window.localStorage.getItem(QOE_KEY) === "open"; } catch { return false; }
}

/**
 * The Network summary and Home QoE drawers, stacked top right of the diagram. The summary is open
 * when a network opens; the QoE drawer starts folded (its row shows the score) and remembers being
 * opened (localStorage). Selecting something folds both to their rows with the detail panel below;
 * closing the panel restores them — unless the user folded the summary themselves with nothing
 * selected. With a panel open, a row opens that drawer over the panel until the selection changes
 * or the arrow folds it. Their width is resizable (remembered). `onUserToggle` runs when the user opens / folds one with nothing
 * selected, or resizes them (the diagram refits).
 */
export function useSummaryDrawer(selection: Selection | null, onUserToggle: () => void): SummaryDrawerState {
  const [userFolded, setUserFolded] = useState(false);
  const [qoeOpen, setQoeOpen] = useState(readQoeOpen);
  const [width, setStoredWidth] = useState(SUMMARY_W);
  const [peek, setPeek] = useState(false);
  const [qoePeek, setQoePeek] = useState(false);
  const selKey = selection ? `${selection.kind}:${selection.id}` : null;

  useEffect(() => { setStoredWidth(readWidth()); }, []);
  const setWidth = useCallback((w: number) => {
    const v = Math.max(SUMMARY_W, Math.round(w));
    setStoredWidth(v);
    try { window.localStorage.setItem(WIDTH_KEY, JSON.stringify({ width: v })); } catch { /* no storage */ }
    onUserToggle();
  }, [onUserToggle]);

  // Another selection (or none) folds a drawer opened over the panel.
  useEffect(() => { setPeek(false); setQoePeek(false); }, [selKey]);

  const toggle = useCallback(() => {
    if (selKey) { setPeek((p) => !p); return; }
    setUserFolded((f) => !f);
    onUserToggle();
  }, [selKey, onUserToggle]);

  const toggleQoe = useCallback(() => {
    if (selKey) { setQoePeek((p) => !p); return; }
    setQoeOpen((o) => {
      try { window.localStorage.setItem(QOE_KEY, o ? "folded" : "open"); } catch { /* private mode */ }
      return !o;
    });
    onUserToggle();
  }, [selKey, onUserToggle]);

  const summary = { open: selKey ? peek : !userFolded, overPanel: !!selKey && peek, toggle };
  const qoe = { open: selKey ? qoePeek : qoeOpen, overPanel: !!selKey && qoePeek, toggle: toggleQoe };
  return { summary, qoe, open: summary.open || qoe.open, overPanel: summary.overPanel || qoe.overPanel, selected: !!selKey, width, setWidth };
}
