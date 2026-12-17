"use client";

import { useSyncExternalStore } from "react";
import { isPhoneUserAgent } from "./phoneAccess";

const subscribe = () => () => {};

/** True on a phone (same rule as middleware.ts). False while prerendering. */
export function useIsPhone(): boolean {
  return useSyncExternalStore(subscribe, () => isPhoneUserAgent(navigator.userAgent), () => false);
}
