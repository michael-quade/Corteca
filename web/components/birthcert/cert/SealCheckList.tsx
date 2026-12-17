import type { Verification } from "@/web/lib/birthcert/seal";

const LABEL: Record<string, string> = { ok: "Unchanged", deleted: "Deleted on request (still covered)", altered: "Changed after sealing", missing: "Missing" };
const TONE: Record<string, string> = { ok: "text-emerald-700", deleted: "text-neutral-600", altered: "text-red-700", missing: "text-red-700" };

/** Each sealed file re-hashed against the manifest, and the manifest against its seal. */
export function SealCheckList({ verification: v }: { verification: Verification }) {
  return (
    <div className="flex flex-col gap-2 text-sm">
      <div className={v.valid ? "font-semibold text-emerald-700" : "font-semibold text-red-700"}>
        {v.valid ? "The record is exactly as it was sealed." : "Something in this record changed after sealing."}
      </div>
      <div className="text-xs text-neutral-600">
        Manifest {v.manifestOk ? "matches" : "does NOT match"} its seal <span className="break-all font-mono">{v.seal}</span>
        {v.matchesExpected !== undefined && <> · {v.matchesExpected ? "matches" : "does NOT match"} the seal you gave</>}
      </div>
      <ul className="m-0 grid list-none gap-x-6 gap-y-0.5 p-0 text-xs sm:grid-cols-2">
        {v.files.map((f) => <li key={f.path} className="flex justify-between gap-3"><span className="truncate font-mono">{f.path}</span><span className={TONE[f.status]}>{LABEL[f.status]}</span></li>)}
      </ul>
    </div>
  );
}
