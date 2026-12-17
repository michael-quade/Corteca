"use client";

// Opening Birth Cert over the MCP visualizer (BirthCertPanel listens), and telling the page's
// certificate rows that something may have changed once it closes.

export const OPEN_EVENT = "corteca:birthcert-open";
export const CHANGED_EVENT = "corteca:birthcert-changed";

export function openBirthCert(network: string) {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { network } }));
}
