"use client";

import { useRef, useState, type SyntheticEvent } from "react";
import * as Popover from "@radix-ui/react-popover";
import { QOE_CAP_MARGIN, QOE_DIMENSIONS, QOE_MAX_PULL, QOE_TONE, capDimension, type QoeScore } from "@/web/lib/qoeScore";
import { QOE_ANCHORS, describeAnchor, formatAnchor, scoreBy } from "@/web/lib/qoeAnchors";
import { QoeRules } from "./QoeRules";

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

/** This home's numbers through steps 3–4: the weighted sum, what was left out, the cap. */
function ThisHome({ qoe }: { qoe: QoeScore }) {
  const scored = qoe.dimensions.filter((d) => d.score != null);
  if (!scored.length || qoe.average == null) return <p>Nothing could be measured yet, so there is no score.</p>;
  const totalWeight = scored.reduce((s, d) => s + d.weight, 0);
  const left = qoe.dimensions.filter((d) => d.score == null);
  const weakest = capDimension(scored);
  if (!weakest) return null;
  const aim = (weakest.score as number) + QOE_CAP_MARGIN;
  const score = <b className="text-neutral-900">{qoe.overall}</b>;
  return (
    <>
      <Formula>
        ({scored.map((d) => `${d.weight}×${d.score}`).join(" + ")}) ÷ {totalWeight} = {qoe.average}
      </Formula>
      <p className="text-[10.5px] text-neutral-500">{scored.map((d) => `${d.label} ${d.score}`).join(" · ")}</p>
      {left.length > 0 && (
        <p>Left out: {left.map((d) => `${d.label} (${d.notApplicable ?? "not measured"})`).join(", ")}.</p>
      )}
      {qoe.internetDown ? (
        <p>The internet is down, so the score is held to {QOE_CAP_MARGIN}: {score}.</p>
      ) : (
        <p>
          Weakest (that can cap) is {weakest.label} at {weakest.score}: {weakest.score} + {QOE_CAP_MARGIN} = {aim}.{" "}
          {aim >= qoe.average ? <>The average is not above that, so nothing comes off: the score is {score}.</>
            : <>The average is {qoe.average - aim} above it, of which at most {QOE_MAX_PULL} comes off: {qoe.average} − {qoe.pull} = {score}.</>}
        </p>
      )}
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
  const noCap = QOE_DIMENSIONS.filter((d) => d.capsTotal === false).map((d) => d.label).join(", ");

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
          </Step>

          <Step n={3} title="The total is the weighted average">
            <Formula>average = Σ (weight × dimension) ÷ Σ weight</Formula>
            <p>Over the dimensions that have a score; one that doesn&apos;t apply (single AP: no backhaul) or wasn&apos;t measured drops out and the other weights count for more.</p>
          </Step>

          <Step n={4} title={`The weakest dimension takes off up to ${QOE_MAX_PULL}`}>
            <Formula>score = average − min({QOE_MAX_PULL}, max(0, average − (weakest + {QOE_CAP_MARGIN})))</Formula>
            <p>
              If the average is more than {QOE_CAP_MARGIN} above the weakest dimension, the excess comes off, but never more than{" "}
              {QOE_MAX_PULL} points. So one bad area shows in the score without hiding everything that works. ◂ marks that dimension.{" "}
              {noCap} never pull the score down: the 30-day view is history (the last 7 days weigh most), and losing
              Corteca doesn&apos;t mean the home lost the internet. One exception: with
              the internet down the score is at most {QOE_CAP_MARGIN}.
            </p>
          </Step>

          <div className="space-y-1 rounded-lg bg-blue-50/60 p-2.5 text-neutral-700">
            <p className="font-semibold text-neutral-900">This home</p>
            <ThisHome qoe={qoe} />
          </div>

          <Step n={5} title="Biggest losses">
            <Formula>points = (100 − measurement) ÷ measurements in its dimension × weight ÷ Σ weight</Formula>
            <p>What each measurement costs the average (before the weakest-dimension pull); all of them add up to 100 − average, give or take rounding. Click one to select the device or link it names.</p>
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
