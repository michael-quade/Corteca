"use client";

import { Hint } from "@/web/components/ui/Hint";
import type { DeviceSoftware } from "@/web/lib/networkSoftware";

const SOURCE = { live: "Corteca's device list", report: "the deployment report (can lag behind an upgrade)" } as const;

/** The firmware load (build), monospace, with where it came from on hover. */
export function FirmwareLoad({ sw }: { sw: DeviceSoftware }) {
  return (
    <Hint text={`Firmware load from ${SOURCE[sw.source]}`}>
      {(id) => <span aria-describedby={id} tabIndex={0} className="font-mono text-[11px]">{sw.load}</span>}
    </Hint>
  );
}

/** The SW matrix release for a load, or "Not in SW matrix" with the release its version points to. */
export function ReleaseName({ sw }: { sw: DeviceSoftware }) {
  if (sw.release) {
    return (
      <Hint text={`SW release matrix: ${sw.load} is listed under ${sw.release}${sw.matrixModel ? ` for ${sw.matrixModel}` : ""}`}>
        {(id) => <span aria-describedby={id} tabIndex={0}>{sw.release}</span>}
      </Hint>
    );
  }
  const hint = `The SW release matrix has no release with load ${sw.load}. Add it on the SW Overview page.`;
  return (
    <Hint text={hint}>
      {(id) => (
        <span aria-describedby={id} tabIndex={0} className="text-xs font-normal text-neutral-500">
          Not in SW matrix
        </span>
      )}
    </Hint>
  );
}
