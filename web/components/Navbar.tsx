"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/web/components/ui/Button";
import { LoginModal } from "@/web/components/modals/LoginModal";
import { NavMenu } from "@/web/components/NavMenu";
import { OPEN_PALETTE_EVENT } from "@/web/components/CommandPalette";
import { useAuth } from "@/web/contexts/AuthContext";
import { useApiStats } from "@/web/contexts/ApiStatsContext";
import { cn } from "@/web/lib/utils";
import { useIsPhone } from "@/web/lib/useIsPhone";

function fmtBytes(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}MB`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}KB`;
  return `${n}B`;
}

const NAV_LINKS = [
  { href: "/dashboard",  label: "Dashboard"  },
  { href: "/api-usage",  label: "API Usage"  },
];

export function Navbar() {
  const { isAuthenticated, email, isLoading, logout } = useAuth();
  const stats = useApiStats();
  const [loginOpen, setLoginOpen] = useState(false);
  const pathname = usePathname();
  // Phones (home-screen app) get a lean bar: the menu and sign-out only, so it fits 360 px.
  const phone = useIsPhone();

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center border-b border-neutral-200 bg-white px-6 max-sm:px-4">
        <Link
          href="/"
          className="text-base font-semibold tracking-tight text-neutral-900 hover:text-neutral-700"
        >
          Corteca
        </Link>

        {isAuthenticated && (
          <nav className={cn("flex items-center gap-2", phone ? "ml-3" : "ml-6")}>
            <NavMenu />
            {NAV_LINKS.filter((l) => !phone || l.href === "/dashboard").map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "rounded-lg border px-3.5 py-1.5 text-sm font-medium transition-colors",
                  pathname === link.href
                    ? "border-blue-200 bg-blue-50 text-blue-700"
                    : "border-neutral-200 bg-white text-neutral-600 hover:border-blue-200 hover:bg-blue-50/50 hover:text-neutral-900"
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        )}

        {isAuthenticated && !phone && (
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent(OPEN_PALETTE_EVENT))}
            className="ml-3 flex items-center gap-2 rounded-md border border-neutral-200 bg-white px-3 py-1.5 text-sm text-neutral-400 transition-colors hover:border-neutral-300 hover:text-neutral-600"
            title="Search pages or subscribers"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
            <kbd className="rounded border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-neutral-400">
              ⌘K
            </kbd>
          </button>
        )}

        {isAuthenticated && !phone && (
          <div className="ml-auto mr-3 flex items-center gap-2 rounded-md border border-neutral-100 bg-neutral-50 px-3 py-1 font-mono text-[11px] text-neutral-400">
            <span className="font-semibold uppercase tracking-wide text-neutral-500 not-italic" style={{ fontFamily: "inherit" }}>Session</span>
            <span className="text-neutral-300">·</span>
            <span title="API calls this session">{stats.calls} calls</span>
            <span className="text-neutral-300">·</span>
            <span title="Bytes sent to Corteca">↑{fmtBytes(stats.bytesSent)}</span>
            <span title="Bytes received from Corteca">↓{fmtBytes(stats.bytesReceived)}</span>
            {stats.rateLimitHits > 0 && (
              <><span className="text-neutral-300">·</span><span className="text-amber-500 font-medium" title="Rate limit hits requiring backoff">⚠ {stats.rateLimitHits} throttled</span></>
            )}
          </div>
        )}
        <div className={cn("flex items-center gap-3", isAuthenticated && !phone ? "" : "ml-auto")}>
          {isLoading ? (
            <span className="h-4 w-24 animate-pulse rounded bg-neutral-200" />
          ) : isAuthenticated ? (
            <>
              <span className={cn("flex items-center gap-1.5 text-sm text-neutral-600", phone && "hidden")}>
                <span className="h-2 w-2 rounded-full bg-green-500" />
                {email}
              </span>
              <Button variant="outline" size="sm" onClick={logout} className="whitespace-nowrap">
                Sign out
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={() => setLoginOpen(true)}>
              Sign in
            </Button>
          )}
        </div>
      </header>

      <LoginModal isOpen={loginOpen} onClose={() => setLoginOpen(false)} />
    </>
  );
}
