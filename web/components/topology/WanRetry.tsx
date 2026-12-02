"use client";

import { createContext, useContext } from "react";

/** Reads the gateway's WAN status again; provided by the network workspace (null outside one). */
export const WanRetryContext = createContext<(() => void) | null>(null);

export const useWanRetry = () => useContext(WanRetryContext);
