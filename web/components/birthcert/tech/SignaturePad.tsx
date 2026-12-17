"use client";

import { useEffect, useRef } from "react";

/** Finger signature on a canvas; reports a PNG data URL once there's enough ink (prototype sign-off). */
export function SignaturePad({ onChange }: { onChange: (png: string | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const ink = useRef(0);
  useEffect(() => {
    const c = ref.current!;
    const dpr = window.devicePixelRatio || 1;
    c.width = c.clientWidth * dpr;
    c.height = c.clientHeight * dpr;
    const ctx = c.getContext("2d")!;
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#001135";
    let last: { x: number; y: number } | null = null;
    const pos = (e: PointerEvent) => { const b = c.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const down = (e: PointerEvent) => { last = pos(e); c.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (!last) return;
      const p = pos(e);
      ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      ink.current += Math.hypot(p.x - last.x, p.y - last.y);
      last = p;
    };
    const up = () => { last = null; if (ink.current > 40) onChange(c.toDataURL("image/png")); };
    c.addEventListener("pointerdown", down);
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    return () => { c.removeEventListener("pointerdown", down); c.removeEventListener("pointermove", move); c.removeEventListener("pointerup", up); c.removeEventListener("pointercancel", up); };
  }, [onChange]);
  const clear = () => {
    const c = ref.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    ink.current = 0;
    onChange(null);
  };
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between"><span className="text-[13px] font-semibold">Signature</span><button type="button" onClick={clear} className="text-sm font-semibold text-[#005AFF]">Clear</button></div>
      <canvas ref={ref} aria-label="Signature pad: sign with your finger" className="h-[110px] w-full touch-none rounded-lg border border-[#C9CDD4] bg-white" />
    </div>
  );
}
