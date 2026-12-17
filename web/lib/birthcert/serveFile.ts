import { NextResponse } from "next/server";
import { sealedFile } from "./view";

// Server: sends one sealed file. Plans are SVG rendered by the server, still served with a CSP that
// allows nothing but inline images, and nosniff.

const PATH_RE = /^(certificate\.json|signature\.png|audit\.log|plans\/[A-Za-z0-9_-]{1,40}\.svg|photos\/[A-Za-z0-9_-]{1,40}\.jpg)$/;

export async function serveSealedFile(certId: string, rev: number | undefined, path: string, opts: { allowAudit?: boolean } = {}) {
  if (!PATH_RE.test(path) || (path === "audit.log" && opts.allowAudit === false)) return new NextResponse("Not found", { status: 404 });
  const f = await sealedFile(certId, rev, path);
  if (!f) return new NextResponse("Not found", { status: 404 });
  if (f.deleted) return new NextResponse("Deleted on the homeowner's request", { status: 410 });
  return new NextResponse(new Uint8Array(f.data), {
    headers: {
      "Content-Type": f.mime,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src data:; style-src 'unsafe-inline'",
    },
  });
}
