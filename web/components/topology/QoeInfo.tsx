"use client";

import { useRef, useState, type SyntheticEvent } from "react";
import * as Popover from "@radix-ui/react-popover";
import { QOE_DIMENSIONS, QOE_TONE, RECENT_SHARE, formatWeight, type QoeScore } from "@/web/lib/qoeScore";
import { QOE_ANCHORS, describeAnchor, formatAnchor, scoreBy } from "@/web/lib/qoeAnchors";
import { QoeRules } from "./QoeRules";
import { USAGE_DAYS, USAGE_FLOOR } from "@/web/lib/qoeUsage";

// Keep clicks and keys inside the popover away from the diagram canvas (it reacts to both).
const stop = (e: SyntheticEvent) => e.stopPropagation();

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[1.25rem_1fr] gap-1.5">
      <span className="mt-px flex h-4 w-4 items-center justify-center rounded-full bg-blue-50 text-[10px] font-semibold text-blue-700">{n}</span>
      <div className="space-y-0.5">
        <p className="font-semibold text-neutral-800">{title}</p>
        <div className="space-y-1 text-neutral-600">{children}</div>
      </div>
    </div>
  );
}

const Formula = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-md bg-neutral-50 px-2 py-1 font-mono text-[10.5px] text-neutral-800">{children}</p>
);

/** This home's numbers through step 3: the weighted sum and what was left out. */
function ThisHome({ qoe }: { qoe: QoeScore }) {
  const scored = qoe.dimensions.filter((d) => d.score != null);
  if (!scored.length || qoe.overall == null) return <p>Nothing could be measured yet, so there is no score.</p>;
  const totalWeight = scored.reduce((s, d) => s + d.weight, 0);
  const left = qoe.dimensions.filter((d) => d.score == null);
  return (
    <>
      <Formula>
        ({scored.map((d) => `${formatWeight(d.weight)}×${d.score}`).join(" + ")}) ÷ {formatWeight(totalWeight)} ={" "}
        <b className="text-neutral-900">{qoe.overall}</b>
      </Formula>
      <p className="text-[10.5px] text-neutral-500">{scored.map((d) => `${d.label} ${d.score}`).join(" · ")}</p>
      {left.length > 0 && (
        <p>Left out: {left.map((d) => `${d.label} (${d.notApplicable ?? "not measured"})`).join(", ")}.</p>
      )}
      {qoe.progress.waiting.length > 0 && <p>Still reading: {qoe.progress.waiting.join(", ")}; the score shows once they are in.</p>}
    </>
  );
}

/** (i) next to "Home QoE": the whole calculation, with this home's numbers, in a popover. */
export function QoeInfo({ qoe }: { qoe: QoeScore }) {
  const [container, setContainer] = useState<Element | null>(null);
  // Open beside the drawer the (i) sits in, not over it: offset = (i) → drawer's left edge.
  const [offset, setOffset] = useState(10);
  const trigger = useRef<HTMLButtonElement>(null);
  const onOpenChange = (open: boolean) => {
    if (!open) return;
    setContainer(document.fullscreenElement);
    const t = trigger.current, box = t?.closest("section");
    if (t && box) setOffset(Math.max(10, t.getBoundingClientRect().left - box.getBoundingClientRect().left + 10));
  };
  const ex = QOE_ANCHORS.gatewayOutages30, multi = QOE_ANCHORS.ethernetRate;
  const groups = [...new Set(QOE_DIMENSIONS.map((d) => d.group))];
  const splitGroups = groups.filter((g) => QOE_DIMENSIONS.filter((d) => d.group === g).length > 1);
  const pct = (x: number) => `${Math.round(x * 100)}%`;

  return (
    <Popover.Root onOpenChange={onOpenChange}>
      <Popover.Trigger
        ref={trigger}
        aria-label="How the Home QoE score is calculated"
        className="flex h-4 w-4 items-center justify-center rounded-full text-neutral-400 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40"
      >
        <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <circle cx="8" cy="8" r="6.5" />
          <path d="M8 7.25v4M8 4.75v.01" strokeLinecap="round" />
        </svg>
      </Popover.Trigger>
      <Popover.Portal container={container ?? undefined}>
        <Popover.Content
          side="left" align="start" sideOffset={offset} collisionPadding={12}
          onClick={stop} onPointerDown={stop} onKeyDown={stop} onWheel={stop}
          className="z-[1000] max-h-[min(75vh,var(--radix-popover-content-available-height))] w-[26rem] max-w-[calc(100vw-2rem)] space-y-3 overflow-y-auto rounded-xl border border-neutral-200 bg-white p-3.5 text-[11px] leading-relaxed shadow-lg"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-neutral-900">How the Home QoE score is calculated</p>
              <p className="text-neutral-500">Preview: weights and points are a first proposal, not calibrated yet.</p>
            </div>
            <Popover.Close aria-label="Close" className="rounded-md p-0.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700">
              <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                <path d="M4 4l8 8M12 4l-8 8" strokeLinecap="round" />
              </svg>
            </Popover.Close>
          </div>

          <Step n={1} title="Each measurement becomes 0–100">
            <p>Every measurement has a few fixed points (value → score), joined by straight lines; better than the first point keeps its score, worse than the last keeps the last.</p>
            <Formula>between two points: score = s₁ + (value − v₁) ÷ (v₂ − v₁) × (s₂ − s₁)</Formula>
            <p>
              E.g. {ex.label.toLowerCase()}: {describeAnchor(ex)}, so 2 → {scoreBy(ex, 2)}.{" "}
              {multi.label}: {describeAnchor(multi)}, so 500 Mbps → {scoreBy(multi, 500)} and {formatAnchor(multi, 50)} → {scoreBy(multi, 50)}.
            </p>
          </Step>

          <Step n={2} title="A dimension is the average of its measurements">
            <p>{QOE_DIMENSIONS.length} dimensions, each 0–100. Measurements that couldn&apos;t be read (still loading, gateway didn&apos;t answer) are left out, never counted as 0.</p>
            <p>
              Measurements taken per access point (outages, reboots, backhaul, airtime) are averaged over the APs{" "}
              <b className="font-semibold text-neutral-800">weighted by use</b>: each AP gets {pct(USAGE_FLOOR)} of an equal share plus{" "}
              {pct(1 - USAGE_FLOOR)} by its share of clients served (online now, or seen on it in the last {USAGE_DAYS} days; for
              outages and backhaul, clients of Beacons behind it count too). So a failing Beacon nobody uses costs little, but
              still something: it may be unused because it is bad.{" "}
              {qoe.usageSource === "now" && "This home's client history couldn't be read, so only clients online now count."}
            </p>
            <Formula>AP weight = {USAGE_FLOOR} ÷ APs + {1 - USAGE_FLOOR} × its clients ÷ all clients</Formula>
          </Step>

          <Step n={3} title="The score is the weighted average">
            <Formula>score = Σ (weight × dimension) ÷ Σ weight</Formula>
            <p>
              Nothing else: no cap, no penalty. Over the dimensions that have a score; one that doesn&apos;t apply (single AP:
              no backhaul) or wasn&apos;t measured drops out and the other weights count for more.
            </p>
            <p>
              {splitGroups.join(", ")} have 30 days of history, so each is split in two: the last 7 days get{" "}
              {pct(RECENT_SHARE)} of its weight, the last 30 days {pct(1 - RECENT_SHARE)}. Readings from right now (APs offline,
              backhaul rating, Ethernet speed) count in the 7-day part.
            </p>
          </Step>

          <div className="space-y-1 rounded-lg bg-blue-50/60 p-2.5 text-neutral-700">
            <p className="font-semibold text-neutral-900">This home</p>
            <ThisHome qoe={qoe} />
          </div>

          <Step n={4} title="Biggest losses">
            <Formula>points = (100 − measurement) ÷ measurements in its dimension × weight ÷ Σ weight</Formula>
            <p>What each measurement costs the score; all of them add up to 100 − score, give or take rounding. Click one to select the device or link it names.</p>
          </Step>

          <Step n={5} title="Calculating">
            <p>
              The score shows once every input is in: the events, the client history, the internet status and three reads of the radios&apos;
              airtime a few seconds apart (the median of the three is used). Until then the ring spins with a progress bar.
            </p>
          </Step>

          <p className="text-neutral-600">
            <span className="font-semibold text-neutral-800">Colours:</span> green {QOE_TONE.good}+, yellow {QOE_TONE.fair}–{QOE_TONE.good - 1},
            red below {QOE_TONE.fair}. No rating words yet.
          </p>

          <div className="space-y-1.5 border-t border-neutral-100 pt-2.5">
            <p className="font-semibold text-neutral-900">Every measurement and its points</p>
            <QoeRules />
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
