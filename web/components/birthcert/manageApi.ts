"use client";

import { fetchWithAuth } from "@/web/lib/fetchWithAuth";
import { lockHeaders } from "./tech/installTarget";

// Starting over, from the phone screens and the desktop pages (server rules in manage.ts):
// discard an unsealed install or an unfinished check-up, retire a sealed certificate.

/** ok, or who has it open (the caller offers Take over and asks again with takeOver). */
export type ManageResult = { ok: true } | { ok: false; lockedBy: string; since: string };

async function send(url: string, init: RequestInit): Promise<ManageResult> {
  const r = await fetchWithAuth(url, init);
  const d = await r.json().catch(() => ({}));
  if (r.status === 409 && d.locked) return { ok: false, lockedBy: String(d.lockedBy ?? ""), since: String(d.since ?? "") };
  // Already gone (someone else discarded it): the result the user wanted.
  if (!r.ok && r.status !== 404) throw new Error(d.error ?? `Failed (${r.status})`);
  return { ok: true };
}

const cert = (id: string) => `/api/birthcert/certificates/${encodeURIComponent(id)}`;
const over = (takeOver: boolean) => (takeOver ? "?takeOver=1" : "");

export const discardInstall = (certId: string, takeOver = false) =>
  send(`${cert(certId)}${over(takeOver)}`, { method: "DELETE", headers: lockHeaders() });

export const discardCheckup = (certId: string, checkupId: string, takeOver = false) =>
  send(`${cert(certId)}/checkups/${encodeURIComponent(checkupId)}${over(takeOver)}`, { method: "DELETE", headers: lockHeaders() });

export const retireCertificate = (certId: string, reason: string) =>
  send(`${cert(certId)}/retire`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason }) });

/** Shared wording, so phone and desktop say the same thing. */
export const MANAGE_TEXT = {
  discardInstall: "The install so far is deleted: address, photos, floor plans and test points. You can then create the Birth Cert again from scratch.",
  discardCheckup: "This check-up's placement and test points are deleted. The certificate and finished check-ups don't change.",
  retire: "The certificate stays readable, with its seal and check-ups, marked as retired. The home can then get a new Birth Cert from scratch. Use it when the equipment was replaced, the install was redone, or the home has a new customer.",
};
