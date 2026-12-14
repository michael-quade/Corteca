// A home's firmware per device: the load (build, "3TN00628MJNI01") and the SW release the
// Beacon SW release matrix (/sw-overview) files it under. MCP only reports the marketing version
// ("1.2601.601"), so the load comes from Corteca's live device list (online devices) or the
// deployment report. Client + server safe (types and wording only).

export interface DeviceSoftware {
  /** Firmware load / build, e.g. "3TN00628MJNI01". */
  load: string;
  /** Marketing version, e.g. "1.2601.601". */
  version: string;
  /** The SW matrix release that lists this load, or null when the matrix doesn't have it. */
  release: string | null;
  /** The matrix column (Beacon model) the load was found under. */
  matrixModel: string | null;
  /** When the matrix doesn't list the load: the release the version points to ("1.2601.601" → "BBDR2601"). */
  derivedRelease: string | null;
  /** Where the load came from: Corteca's live device list (current) or the deployment report (can lag). */
  source: "live" | "report";
}

export interface NetworkSoftwareResponse {
  /** By device MAC (AA-BB-…). */
  devices: Record<string, DeviceSoftware>;
}

/**
 * Whether two devices run different software. Different Beacon models have different loads
 * for the same release (Beacon 6 and Beacon 2 both on BBDR2601zr), so the SW matrix release
 * decides; only when the matrix doesn't list one of the loads are the loads compared.
 */
export function differentSoftware(a: DeviceSoftware, b: DeviceSoftware): boolean {
  if (a.release && b.release) return a.release !== b.release;
  return a.load !== b.load;
}
