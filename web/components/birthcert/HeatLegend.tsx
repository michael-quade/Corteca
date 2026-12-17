import { HEAT_LEGEND } from "@/web/lib/birthcert/plan";

/** The coverage map's colour key. */
export function HeatLegend({ extra }: { extra?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#3A404C]">
      {HEAT_LEGEND.map((l) => <span key={l.label} className="flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: l.color }} />{l.label}</span>)}
      {extra && <span>{extra}</span>}
    </div>
  );
}
