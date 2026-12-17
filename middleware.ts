import { NextRequest, NextResponse } from 'next/server';
import { PHONE_BLOCKED_PAGE, PHONE_OVERRIDE_PARAM, isPhonePage, isPhoneUserAgent } from '@/web/lib/phoneAccess';

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Always allow the gate login page and its API endpoint
  if (pathname.startsWith('/gate') || pathname.startsWith('/api/gate')) {
    return NextResponse.next();
  }

  // Vercel cron jobs carry no cookies; the routes check `Authorization: Bearer $CRON_SECRET` themselves.
  if (pathname.startsWith('/api/cron/')) return NextResponse.next();

  // If gate credentials are not configured (local dev), skip the check
  const siteUser = process.env.SITE_USERNAME;
  const sitePass = process.env.SITE_PASSWORD;
  if (!siteUser || !sitePass) return phoneCheck(req);

  const expected = btoa(`${siteUser}:${sitePass}`);
  const cookie   = req.cookies.get('site_auth')?.value;

  if (cookie !== expected) {
    return NextResponse.redirect(new URL('/gate', req.url));
  }

  return phoneCheck(req);
}

/**
 * Phones get only the pages in PHONE_PAGES; any other page goes to /not-on-phone, which links
 * back with ?desktop=1 to open it anyway (that one page only, nothing stored). API routes stay
 * open: the allowed pages use them too.
 */
function phoneCheck(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;
  if (pathname.startsWith('/api/') || isPhonePage(pathname)) return NextResponse.next();
  if (searchParams.get(PHONE_OVERRIDE_PARAM) === '1') return NextResponse.next();
  if (!isPhoneUserAgent(req.headers.get('user-agent'))) return NextResponse.next();
  const to = new URL(PHONE_BLOCKED_PAGE, req.url);
  to.searchParams.set('from', pathname + req.nextUrl.search);
  return NextResponse.redirect(to);
}

export const config = {
  // Static images in public/ skip the gate: the image optimizer (_next/image) fetches
  // them server-side without the visitor's cookie, so gating them broke the login
  // page's background (400 "isn't a valid image"). The web app manifest is fetched without
  // cookies too, so it skips the gate as well (it holds only the app's name and icons).
  matcher: ['/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:jpg|jpeg|png|gif|svg|webp|avif|ico)$).*)'],
};
