"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/web/lib/utils";

// Option B building blocks (Nokia WiFi app style, from the proposal's B1–B11 screens): white
// screens, back / help icons, bold title over grey text, full-width blue buttons, radio lists.
// Blue #005AFF, navy #001135, ink #12141A, grey text #5B6270, hairlines #DADDE3.

export function BPage({ onBack, onHelp, title, sub, big, children, foot }: {
  onBack?: () => void;
  onHelp?: () => void;
  title: ReactNode;
  sub?: ReactNode;
  big?: boolean;
  children?: ReactNode;
  foot?: ReactNode;
}) {
  return (
    <div className="flex h-full flex-col bg-white text-[#12141A]">
      <div className="flex items-center justify-between px-3.5 pt-3.5">
        {onBack ? <IconButton label="Back" onClick={onBack}><path d="M15 5 L8 12 L15 19" /></IconButton> : <span className="w-11" />}
        {onHelp ? <IconButton label="Help" onClick={onHelp}><circle cx="12" cy="12" r="9.5" /><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5V14" /><path d="M12 17v.01" /></IconButton> : <span className="w-11" />}
      </div>
      <div className="flex flex-col gap-2 px-6 pt-1.5">
        <h1 className={cn("m-0 font-bold leading-tight", big ? "text-[28px]" : "text-[22px]")}>{title}</h1>
        {sub && <p className="m-0 text-sm leading-relaxed text-[#5B6270]">{sub}</p>}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-6 py-4">{children}</div>
      {foot && <div className="flex flex-col gap-2.5 px-6 pb-6 pt-3">{foot}</div>}
    </div>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-neutral-100">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#12141A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
    </button>
  );
}

export function BButton({ variant = "default", small, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default" | "primary" | "danger" | "light"; small?: boolean }) {
  return (
    <button
      type="button"
      {...rest}
      className={cn(
        "flex items-center justify-center gap-2 rounded-lg border text-[15px] font-medium disabled:cursor-not-allowed disabled:opacity-45",
        small ? "h-[34px] w-auto self-start rounded-md px-3.5 text-[13px]" : "h-12 w-full flex-shrink-0",
        variant === "primary" && "border-[#005AFF] bg-[#005AFF] font-semibold text-white hover:bg-[#0046C7]",
        variant === "default" && "border-[#C9CDD4] bg-white text-[#12141A] hover:bg-neutral-50",
        variant === "danger" && "border-[#F5B5B5] bg-white text-red-700",
        variant === "light" && "border-white bg-white font-semibold text-[#001135]",
        className,
      )}
    />
  );
}

export function BNote({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warn" }) {
  return (
    <div className={cn("flex gap-2 text-[12.5px] leading-snug", tone === "warn" ? "rounded-lg bg-[#FFF8EE] p-2.5 text-amber-900" : "text-[#5B6270]")}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={tone === "warn" ? "#B45309" : "#005AFF"} strokeWidth="2" strokeLinecap="round" className="mt-px flex-shrink-0" aria-hidden>
        <circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.01" />
      </svg>
      <span>{children}</span>
    </div>
  );
}

export function BList({ children, label, role }: { children: ReactNode; label?: string; role?: string }) {
  return <div role={role} aria-label={label} className="flex-shrink-0 divide-y divide-[#DADDE3] overflow-hidden rounded-xl border border-[#DADDE3] bg-white">{children}</div>;
}

export function BRow({ children, onClick, ...rest }: { children: ReactNode; onClick?: () => void } & Record<string, unknown>) {
  const cls = "flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-2 text-left text-[14.5px]";
  return onClick
    ? <button type="button" onClick={onClick} className={cn(cls, "hover:bg-neutral-50")} {...rest}>{children}</button>
    : <div className={cls} {...rest}>{children}</div>;
}

export const Radio = ({ on }: { on: boolean }) => (
  <span className={cn("flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full", on ? "border-2 border-[#005AFF]" : "border-[1.5px] border-[#9AA1AC]")}>
    {on && <span className="h-2.5 w-2.5 rounded-full bg-[#005AFF]" />}
  </span>
);

export const Tick = () => (
  <span aria-label="Done" className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-[#005AFF]">
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5 10 17 19 7" /></svg>
  </span>
);

export function BCard({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex flex-shrink-0 flex-col gap-2 overflow-hidden rounded-xl border border-[#DADDE3] bg-white px-4 py-3.5", className)}>{children}</div>;
}

export function BSeg<T extends string>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-shrink-0 rounded-[10px] bg-[#F1F3F6] p-[3px]">
      {options.map((o) => (
        <button
          key={o.value} type="button" role="tab" aria-selected={o.value === value} onClick={() => onChange(o.value)}
          className={cn("h-[38px] flex-1 truncate rounded-lg text-sm", o.value === value ? "bg-white font-semibold text-[#12141A] shadow-[0_1px_2px_rgba(0,17,53,0.15)]" : "text-[#5B6270]")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function BChips({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-1.5">{children}</div>;
}

export function BChip({ on, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { on?: boolean }) {
  return (
    <button
      type="button" aria-pressed={on} {...rest}
      className={cn("flex h-9 items-center rounded-full border px-3.5 text-[13px] disabled:opacity-40", on ? "border-[#005AFF] bg-[#005AFF] font-semibold text-white" : "border-[#C9CDD4] bg-white text-[#12141A]")}
    />
  );
}

export function BStat({ label, value, unit }: { label: string; value: ReactNode; unit?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-[#DADDE3] bg-white px-3.5 py-3">
      <span className="text-xs text-[#5B6270]">{label}</span>
      <span className="text-[26px] font-medium leading-tight text-[#005AFF]">{value}</span>
      {unit && <span className="text-xs text-[#005AFF]">{unit}</span>}
    </div>
  );
}

export function BProgress({ pct }: { pct: number }) {
  return <div className="h-1 overflow-hidden rounded bg-[#E5EDFF]"><div className="h-1 bg-[#005AFF] transition-[width] duration-200" style={{ width: `${Math.min(100, pct)}%` }} /></div>;
}

/** Placeholder artwork, visibly marked: replace with the official illustration set before sharing. */
export function Placeholder({ kind, dark }: { kind: string; dark?: boolean }) {
  return (
    <div className={cn("mx-auto flex h-32 w-56 flex-col items-center justify-center gap-1 rounded-[50%] text-center text-[11px]", dark ? "bg-[#0A2563] text-[#A9B8D8]" : "bg-[#E5EDFF] text-[#3A5BA8]")}>
      <span className="font-semibold">{kind}</span>
      <span>Placeholder illustration</span>
    </div>
  );
}
