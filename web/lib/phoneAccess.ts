// Phones see only the parts of the dashboard that work on a small screen. Tablets and computers
// get the full app. Not access control: "Request desktop site" changes the user agent and gets
// past it, which is accepted (every user is signed in anyway).
//
// Shared by middleware.ts (blocks other pages) and the client (hides them from the menu,
// dashboard and ⌘K palette), so both use the same simple user-agent rule.

/**
 * Pages a phone may open (exact path or anything under it). "/" and /gate stay open for sign-in.
 * /certificates is for looking up past certificates and check-ups from the Birth Cert screen; the
 * phone's menu and dashboard offer only the visualizer and Birth Cert (navItems.tsx `device`).
 */
export const PHONE_PAGES = ["/dashboard", "/mcp-network-visualizer", "/install", "/certificates"];

/** Where a phone lands when it opens another page. */
export const PHONE_BLOCKED_PAGE = "/not-on-phone";

/** `?desktop=1` opens one page anyway. Nothing is saved: the next page is checked again. */
export const PHONE_OVERRIDE_PARAM = "desktop";

/** A phone, not a tablet: Android tablets leave out "Mobile"; iPads report a Mac (iPadOS 13+) or "iPad". */
export function isPhoneUserAgent(ua: string | null | undefined): boolean {
  if (!ua) return false;
  if (/iPad|Tablet/i.test(ua)) return false;
  return /iPhone|iPod|Windows Phone|Android.+Mobile|Mobi/i.test(ua);
}

export function isPhonePage(pathname: string): boolean {
  if (pathname === "/" || pathname === PHONE_BLOCKED_PAGE || pathname.startsWith("/gate")) return true;
  return PHONE_PAGES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
