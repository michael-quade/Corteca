"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/web/contexts/AuthContext";
import { LandingCard } from "@/web/components/landing/LandingCard";
import { FeaturedCard } from "@/web/components/landing/FeaturedCard";
import { OtherAppsSelect } from "@/web/components/landing/OtherAppsSelect";
import { NAV_ITEMS, DASHBOARD_CARD_HREFS, DASHBOARD_FEATURED_HREF, visibleNavItems, type NavItem } from "@/web/lib/navItems";
import { useIsPhone } from "@/web/lib/useIsPhone";

const FEATURED = NAV_ITEMS.find((i) => i.href === DASHBOARD_FEATURED_HREF);

/**
 * Wide tiles and the "Other applications" picker. On a phone (the home-screen app) just two equal
 * choices, the network visualizer and Birth Cert, with no featured tile.
 */
function tiles(phone: boolean): { cards: NavItem[]; other: NavItem[]; featured: NavItem | undefined } {
  if (phone) return { cards: visibleNavItems(true).filter((i) => i.href !== "/dashboard"), other: [], featured: undefined };
  const items = visibleNavItems(false).filter((i) => i.href !== "/dashboard" && i.href !== DASHBOARD_FEATURED_HREF);
  return {
    featured: FEATURED,
    cards: DASHBOARD_CARD_HREFS.map((href) => items.find((i) => i.href === href)).filter((i): i is NavItem => !!i),
    // Everything else goes in the "Other applications" picker.
    other: items.filter((i) => !DASHBOARD_CARD_HREFS.includes(i.href)),
  };
}

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

// "michael.quade@nokia.com" → "Michael"; "mquade" → "Mquade".
function firstName(login: string | null): string | null {
  if (!login) return null;
  const word = login.split("@")[0].split(/[._-]/)[0];
  return word ? word.charAt(0).toUpperCase() + word.slice(1) : null;
}

export default function DashboardPage() {
  const { isAuthenticated, isLoading, email } = useAuth();
  // Time of day is computed after mount so the static prerender doesn't pin it.
  const [hello, setHello] = useState("Welcome");
  const { cards: CARDS, other: OTHER, featured } = tiles(useIsPhone());

  useEffect(() => { setHello(greeting()); }, []);

  if (isLoading || !isAuthenticated) {
    return (
      <main className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-300 border-t-blue-600" />
      </main>
    );
  }

  const name = firstName(email);

  return (
    // Plain light ground like the Corteca console home (covers the global background image).
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#f7f8fa]">
      <main className="mx-auto max-w-[1520px] px-6 pb-16 pt-12 lg:px-12">
        <header className="mb-14">
          <h1 className="text-[34px] font-light tracking-tight text-neutral-900">
            {hello}{name && <>, <span className="font-semibold">{name}</span></>}
          </h1>
          {email && <p className="mt-1 text-sm text-neutral-500">Signed in as {email}</p>}
        </header>

        <section aria-labelledby="dashboards-heading">
          <h2 id="dashboards-heading" className="mb-5 text-[15px] font-semibold text-neutral-900">Corteca dashboards</h2>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(300px,0.72fr)_1fr_1fr]">
            {featured && <FeaturedCard title={featured.title} description={featured.description} href={featured.href} />}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:col-span-2">
              {CARDS.map((c, i) => (
                <LandingCard
                  key={c.href} title={c.title} description={c.description} icon={c.icon} href={c.href}
                  // With an odd count the last tile spans both columns, so the rows stay even
                  // and the featured tile keeps its height.
                  className={CARDS.length % 2 === 1 && i === CARDS.length - 1 ? "md:col-span-2" : undefined}
                />
              ))}
            </div>
          </div>
        </section>

        {OTHER.length > 0 && (
          <section aria-labelledby="other-heading" className="mt-14">
            <h2 id="other-heading" className="mb-5 text-[15px] font-semibold text-neutral-900">Other applications</h2>
            <OtherAppsSelect items={OTHER} />
          </section>
        )}
      </main>
    </div>
  );
}
