import { createHash } from "node:crypto";

// Server: the seal, kept identical to the gateway prototype (internal/app/seal.go) so a bundle
// still passes its `birthcert verify`. A manifest maps each file path to its SHA-256; the seal is
// the SHA-256 of the canonical JSON {certificateId, revision, sealedAt, files} with the keys in
// that order, files sorted by path, sealedAt RFC 3339 UTC to whole seconds ("…T11:42:00Z", what
// Go's RFC3339Nano prints for a whole second). Verification trusts only the manifest: every file
// is re-hashed, so a changed file shows as "altered".

export interface Manifest {
  certificateId: string;
  revision: number;
  sealedAt: string;
  algorithm: "SHA-256";
  files: Record<string, string>;
  seal: string;
}

export type FileStatus = "ok" | "deleted" | "altered" | "missing";

export interface Verification {
  certificateId: string;
  revision: number;
  sealedAt: string;
  seal: string;
  /** The manifest still hashes to its seal. */
  manifestOk: boolean;
  /** The seal matches the one the caller expected (from a printed copy / link), when given. */
  matchesExpected?: boolean;
  files: { path: string; status: FileStatus }[];
  valid: boolean;
}

export const sha256 = (b: Buffer | Uint8Array | string) => createHash("sha256").update(b).digest("hex");

/** RFC 3339 UTC, whole seconds. */
export function sealTime(d = new Date()): string {
  return new Date(Math.floor(d.getTime() / 1000) * 1000).toISOString().replace(".000Z", "Z");
}

// Go's encoding/json escapes <, > and & (and U+2028/9); file paths never contain them, but match anyway.
const goJson = (v: unknown) => JSON.stringify(v)
  .replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026")
  .replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

export function canonicalBody(m: Pick<Manifest, "certificateId" | "revision" | "sealedAt" | "files">): string {
  const files: Record<string, string> = {};
  for (const k of Object.keys(m.files).sort()) files[k] = m.files[k];
  return goJson({ certificateId: m.certificateId, revision: m.revision, sealedAt: m.sealedAt, files });
}

export function computeSeal(m: Pick<Manifest, "certificateId" | "revision" | "sealedAt" | "files">): string {
  return sha256(canonicalBody(m));
}

export function buildManifest(certificateId: string, revision: number, sealedAt: string, files: Record<string, string>): Manifest {
  const m: Manifest = { certificateId, revision, sealedAt, algorithm: "SHA-256", files, seal: "" };
  m.seal = computeSeal(m);
  return m;
}

/**
 * Checks a sealed revision. `read(path)` returns the stored bytes, "deleted" for a photo removed on
 * the homeowner's request (still verifies: its hash stays in the manifest), or null when missing.
 */
export async function verifyManifest(
  m: Manifest,
  read: (path: string) => Promise<Buffer | "deleted" | null>,
  expectSeal?: string,
): Promise<Verification> {
  const v: Verification = {
    certificateId: m.certificateId, revision: m.revision, sealedAt: m.sealedAt, seal: m.seal,
    manifestOk: computeSeal(m) === m.seal, files: [], valid: false,
  };
  if (expectSeal) v.matchesExpected = expectSeal.toLowerCase() === m.seal.toLowerCase();
  let ok = v.manifestOk && v.matchesExpected !== false;
  for (const path of Object.keys(m.files).sort()) {
    const b = await read(path);
    const status: FileStatus = b === "deleted" ? "deleted" : b === null ? "missing" : sha256(b) === m.files[path] ? "ok" : "altered";
    if (status === "altered" || status === "missing") ok = false;
    v.files.push({ path, status });
  }
  v.valid = ok;
  return v;
}
