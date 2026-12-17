"use client";

import { AuthProvider } from "@/web/contexts/AuthContext";
import { ApiStatsProvider } from "@/web/contexts/ApiStatsContext";
import { ApiLogProvider } from "@/web/contexts/ApiLogContext";
import { ToastProvider } from "@/web/contexts/ToastContext";
import { Navbar } from "@/web/components/Navbar";
import { ReloginModal } from "@/web/components/modals/ReloginModal";
import { ApiLogPanel } from "@/web/components/ApiLogPanel";
import { ToastStack } from "@/web/components/ToastStack";
import { CommandPalette } from "@/web/components/CommandPalette";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useIsPhone } from "@/web/lib/useIsPhone";


/** The Birth Cert flow fills the screen like an app: no navbar, ⌘K or API log (sign-in still applies). */
const isAppScreen = (path: string) => path === "/install" || path.startsWith("/install/");

export function Providers({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const phone = useIsPhone();
  if (isAppScreen(pathname)) {
    return (
      <AuthProvider>
        <ApiLogProvider>
          <ApiStatsProvider>
            <ReloginModal />
            {children}
          </ApiStatsProvider>
        </ApiLogProvider>
      </AuthProvider>
    );
  }
  return (
    <AuthProvider>
      <ApiLogProvider>
        <ApiStatsProvider>
          <ToastProvider>
            <Navbar />
            <ReloginModal />
            <CommandPalette />
            {children}
            {!phone && <ApiLogPanel />}
            <ToastStack />
          </ToastProvider>
        </ApiStatsProvider>
      </ApiLogProvider>
    </AuthProvider>
  );
}
