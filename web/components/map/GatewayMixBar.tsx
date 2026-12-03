"use client";

import { cn } from "@/web/lib/utils";
import { GATEWAY_KINDS, GATEWAY_KIND_META, pct, type GatewayKind } from "@/web/lib/homeApStats";
import { MGMT_COLOR, MGMT_KINDS, MGMT_META, type MgmtKind } from "@/web/lib/managementType";
import { GATEWAY_COLOR } from "./gatewayColors";

interface MixBarProps<K extends string> {
  kinds: K[];
  counts: Record<K, number>;
  meta: Record<K, { label: string; hint: string }>;
  colors: Record<K, string>;
  /** Kinds whose fill is dark enough for white segment text. */
  darkFill: K[];
  total: number;
  selected: K | null;
  onSelect: (k: K | null) => void;
}

/**
 * Share of homes per category: one 100% bar (segments labelled when wide enough) over a legend
 * whose rows filter the table.
 */
export function MixBar<K extends string>({ kinds: all, counts, meta, colors, darkFill, total, selected, onSelect }: MixBarProps<K>) {
  const kinds = all.filter((k) => counts[k] > 0);
  return (
    <div className="space-y-3">
      <div className="flex h-9 w-full gap-[2px] overflow-hidden rounded-lg" role="img"
        aria-label={kinds.map((k) => `${meta[k].label} ${counts[k]} (${pct(counts[k], total)})`).join(", ")}>
        {kinds.map((k) => {
          const share = total ? counts[k] / total : 0;
          return (
            <button
              key={k} type="button" onClick={() => onSelect(selected === k ? null : k)}
              title={`${meta[k].label}: ${counts[k].toLocaleString()} homes (${pct(counts[k], total)})`}
              style={{ width: `${share * 100}%`, backgroundColor: colors[k] }}
              className={cn(
                "flex min-w-[3px] items-center justify-center overflow-hidden text-xs font-semibold transition-opacity",
                darkFill.includes(k) ? "text-white" : "text-neutral-900",
                selected && selected !== k && "opacity-30",
              )}
            >
              {share >= 0.08 && <span className="truncate px-1 tabular-nums">{pct(counts[k], total)}</span>}
            </button>
          );
        })}
      </div>

      <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {kinds.map((k) => (
          <li key={k}>
            <button
              type="button" onClick={() => onSelect(selected === k ? null : k)} title={meta[k].hint}
              aria-pressed={selected === k}
              className={cn(
                "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-neutral-50",
                selected === k && "bg-blue-50 ring-1 ring-blue-600",
              )}
            >
              <span className="h-3 w-3 shrink-0 rounded-sm" style={{ backgroundColor: colors[k] }} />
              <span className="min-w-0 flex-1 truncate text-neutral-700">{meta[k].label}</span>
              <span className="font-semibold tabular-nums text-neutral-900">{counts[k].toLocaleString()}</span>
              <span className="w-12 text-right text-xs tabular-nums text-neutral-500">{pct(counts[k], total)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Homes by the type of their primary gateway. */
export function GatewayMixBar({ byKind, total, selected, onSelect }: {
  byKind: Record<GatewayKind, number>;
  total: number;
  selected: GatewayKind | null;
  onSelect: (k: GatewayKind | null) => void;
}) {
  return (
    <MixBar kinds={GATEWAY_KINDS} counts={byKind} meta={GATEWAY_KIND_META} colors={GATEWAY_COLOR}
      darkFill={["beacon", "ont"]} total={total} selected={selected} onSelect={onSelect} />
  );
}

/** Legend rows are half the card wide: "Legacy Home Agent" doesn't fit next to its numbers. */
const LEGEND_META = { ...MGMT_META, homeAgent: { ...MGMT_META.homeAgent, label: MGMT_META.homeAgent.short } };

/** Homes by how Corteca manages them: TR-369 / USP or legacy Home Agent. */
export function ManagementMixBar({ byMgmt, total, selected, onSelect }: {
  byMgmt: Record<MgmtKind, number>;
  total: number;
  selected: MgmtKind | null;
  onSelect: (k: MgmtKind | null) => void;
}) {
  return (
    <MixBar kinds={MGMT_KINDS} counts={byMgmt} meta={LEGEND_META} colors={MGMT_COLOR}
      darkFill={["usp"]} total={total} selected={selected} onSelect={onSelect} />
  );
}
