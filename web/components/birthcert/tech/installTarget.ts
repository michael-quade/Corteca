"use client";

import { LOCK_HEADER } from "@/web/lib/birthcert/workShared";

// What this page's Birth Cert flow works on (?cert= or ?checkup=, set once per page) and this
// browser tab's lock id (sessionStorage: survives a reload of the tab, not shared with other tabs).

let query = "";

export function setTarget(kind: "cert" | "checkup", id: string) {
  query = `${kind}=${encodeURIComponent(id)}`;
}

/** The URL with this flow's ?cert= / ?checkup= added. */
export function withTarget(url: string): string {
  if (!query) return url;
  return `${url}${url.includes("?") ? "&" : "?"}${query}`;
}

const KEY = "corteca.birthcertLock";

export function lockId(): string {
  let id = sessionStorage.getItem(KEY);
  if (!id) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
    sessionStorage.setItem(KEY, id);
  }
  return id;
}

export const lockHeaders = (): Record<string, string> => ({ [LOCK_HEADER]: lockId() });
