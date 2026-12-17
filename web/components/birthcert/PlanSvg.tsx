"use client";

import { forwardRef } from "react";
import { PX, inner, type PlanOptions } from "@/web/lib/birthcert/plan";
import type { Floor } from "@/web/lib/birthcert/types";

/**
 * A floor plan drawn by plan.ts (string markup, every text value escaped there). Pointer handlers
 * are optional: the editor and walk test use them, the certificate pages don't.
 */
export const PlanSvg = forwardRef<SVGSVGElement, {
  floor: Floor;
  options: PlanOptions;
  label: string;
  className?: string;
  onPointerDown?: (e: React.PointerEvent<SVGSVGElement>) => void;
  onPointerMove?: (e: React.PointerEvent<SVGSVGElement>) => void;
  onPointerUp?: (e: React.PointerEvent<SVGSVGElement>) => void;
}>(function PlanSvg({ floor, options, label, className, ...handlers }, ref) {
  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${floor.w * PX} ${floor.h * PX}`}
      role="img"
      aria-label={label}
      className={className ?? "h-auto w-full touch-none select-none"}
      onPointerDown={handlers.onPointerDown}
      onPointerMove={handlers.onPointerMove}
      onPointerUp={handlers.onPointerUp}
      onPointerCancel={handlers.onPointerUp}
      dangerouslySetInnerHTML={{ __html: inner(floor, options) }}
    />
  );
});
