import { routes } from "@/configs/routes";

export const NEXT_PARAM = "next";

export function safeNextPath(value: string | string[] | null | undefined) {
  const path = Array.isArray(value) ? value[0] : value;

  if (!path || !path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) {
    return routes.home;
  }

  return path;
}

export function loginPath(next?: string) {
  if (!next || next === routes.home) return routes.auth.login;

  return `${routes.auth.login}?${NEXT_PARAM}=${encodeURIComponent(next)}`;
}

export function getOrigin(request: Request) {
  return (
    request.headers.get("origin") ??
    (process.env.SITE_URL ? new URL(process.env.SITE_URL).origin : new URL(request.url).origin)
  );
}
