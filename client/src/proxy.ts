import { NextResponse, type NextRequest } from "next/server";

import { adminRoles, guestOnlyRoutes, protectedRoutes, routes } from "./configs/routes";
import { EXPIRES_COOKIE, ROLE_COOKIE, SESSION_COOKIE } from "./lib/auth/cookies";
import { loginPath, NEXT_PARAM } from "./lib/auth/redirect";

const matchesRoute = (pathname: string, prefixes: string[]) =>
  prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);
  const redirect = (path: string) => NextResponse.redirect(new URL(path, request.url));

  // Access token expired: renew it (refresh cookie) and come back to the same page.
  const expiresAt = Number(request.cookies.get(EXPIRES_COOKIE)?.value);

  if (hasSession && Number.isFinite(expiresAt) && expiresAt > 0 && expiresAt <= Date.now()) {
    return redirect(`/api/auth/renew?${NEXT_PARAM}=${encodeURIComponent(`${pathname}${search}`)}`);
  }

  if (!hasSession && matchesRoute(pathname, protectedRoutes)) {
    return redirect(loginPath(`${pathname}${search}`));
  }

  if (hasSession && matchesRoute(pathname, guestOnlyRoutes)) {
    return redirect(routes.home);
  }

  // The role cookie is only used for navigation; the backend enforces authorization.
  // Not allowed: answer 404 so the page's existence isn't revealed.
  if (hasSession && matchesRoute(pathname, [routes.admin])) {
    const role = request.cookies.get(ROLE_COOKIE)?.value ?? "";

    if (!adminRoles.includes(role)) {
      return NextResponse.rewrite(new URL("/404", request.url), { status: 404 });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
