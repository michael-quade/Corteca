"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { NAV_ITEMS } from "@/web/lib/navItems";
import { PHONE_OVERRIDE_PARAM, PHONE_PAGES } from "@/web/lib/phoneAccess";

/** Where middleware.ts sends a phone that opens a page meant for a computer. */
export default function NotOnPhonePage() {
  const [from, setFrom] = useState<string | null>(null);
  useEffect(() => {
    const f = new URLSearchParams(window.location.search).get("from");
    // Only a path on this site (never "//host" or a full URL).
    if (f && f.startsWith("/") && !f.startsWith("//")) setFrom(f);
  }, []);
  const page = from ? NAV_ITEMS.find((i) => from === i.href || from.startsWith(`${i.href}?`) || from.startsWith(`${i.href}/`)) : undefined;
  const anyway = from ? `${from}${from.includes("?") ? "&" : "?"}${PHONE_OVERRIDE_PARAM}=1` : null;
  const allowed = PHONE_PAGES.filter((p) => p !== "/dashboard").map((p) => NAV_ITEMS.find((i) => i.href === p)).filter((i) => !!i);

  return (
    <main className="min-h-[calc(100vh-3.5rem)] bg-[#f5f7fa] px-4 py-10">
      <div className="mx-auto flex max-w-md flex-col gap-5 rounded-2xl bg-white p-6 shadow-[0_1px_3px_rgba(0,0,0,0.08)]">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-lg font-semibold text-neutral-900">Available on a computer</h1>
          <p className="text-sm text-neutral-700">
            {page ? <><span className="font-medium">{page.title}</span> is</> : "This page is"} made for a larger screen.
            On a phone you can use:
          </p>
        </div>
        <nav className="flex flex-col gap-2">
          {allowed.map((i) => (
            <Link key={i.href} href={i.href} className="flex items-center gap-3 rounded-lg px-3 py-3 ring-1 ring-neutral-200 hover:bg-neutral-50">
              <span className="text-blue-600 [&>svg]:h-5 [&>svg]:w-5">{i.icon}</span>
              <span className="text-sm font-medium text-blue-600">{i.title}</span>
            </Link>
          ))}
        </nav>
        {anyway && (
          <p className="border-t border-neutral-100 pt-4 text-xs text-neutral-500">
            <a href={anyway} className="font-medium text-blue-600 hover:underline">Open this page anyway</a>
            {" "}— it may be hard to use on a phone. This applies to this page only.
          </p>
        )}
      </div>
    </main>
  );
}
