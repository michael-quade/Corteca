import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { prisma } from "@/web/lib/prisma";

// Server: ids, walk-test sample signing, the signed-in user's name, the audit log. Who may work
// on a certificate is decided in work.ts (any signed-in dashboard user, one at a time).

export const newId = (bytes = 9) => randomBytes(bytes).toString("base64url");

/** A secret for signing walk-test samples: BIRTHCERT_SECRET, else derived from the Corteca client secret. */
function signingKey(): string {
  const k = process.env.BIRTHCERT_SECRET || process.env.CORTECA_CLIENT_SECRET;
  if (!k) throw new Error("No signing secret configured");
  return createHmac("sha256", k).update("birthcert-sample-v1").digest("hex");
}

/** HMAC over a sample and the certificate it was read for, so the phone can't invent or move one. */
export function signSample(certId: string, sample: unknown): string {
  return createHmac("sha256", signingKey()).update(`${certId}\n${JSON.stringify(sample)}`).digest("base64url");
}

export function checkSample(certId: string, sample: unknown, sig: string): boolean {
  const want = Buffer.from(signSample(certId, sample));
  const got = Buffer.from(String(sig));
  return want.length === got.length && timingSafeEqual(want, got);
}

/** The signed-in dashboard user (created-by, lock holder, audit). */
export function operatorName(req: NextRequest): string {
  return req.cookies.get("corteca_email")?.value || "operator";
}

export async function audit(certId: string, role: "user" | "system", actor: string, action: string, detail = "") {
  await prisma.birthCertAudit.create({ data: { certId, role, actor, action, detail: detail.slice(0, 500) } });
}
