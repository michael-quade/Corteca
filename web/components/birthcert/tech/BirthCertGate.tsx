"use client";

import { useAuth } from "@/web/contexts/AuthContext";
import { BirthCertApp } from "./BirthCertApp";
import { Frame } from "./Frame";

/** Birth Cert needs the dashboard sign-in (AuthContext sends signed-out users to the login page). */
export function BirthCertGate() {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading || !isAuthenticated) {
    return <Frame><div className="flex h-full items-center justify-center bg-white"><span className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-200 border-t-[#005AFF]" /></div></Frame>;
  }
  return <BirthCertApp />;
}
