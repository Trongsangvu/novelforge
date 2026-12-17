import "server-only";

import { cookies } from "next/headers";

import type { LoginResponse } from "@/features/auth/types/auth";

import { ApiError } from "../api/error";
import {
  cookieSecure,
  EXPIRES_COOKIE,
  REFRESH_COOKIE,
  REMEMBER_COOKIE,
  ROLE_COOKIE,
  SESSION_COOKIE,
} from "./cookies";

const REFRESH_PATH = "/api/auth";
const DEFAULT_ACCESS_TTL_MS = 15 * 60 * 1000;

export type RefreshToken = { value: string; maxAge?: number };

type SessionOptions = {
  /** true → persistent cookies, false → dropped when the browser closes, omitted → keep the current choice. */
  remember?: boolean;
};

/** The backend sets nf_refresh for its own origin/path; read it so it can be re-issued here. */
export function readRefreshToken(headers: Headers): RefreshToken | null {
  const raw = headers.getSetCookie().find((value) => value.startsWith(`${REFRESH_COOKIE}=`));

  if (!raw) return null;

  const [pair, ...attributes] = raw.split(";").map((part) => part.trim());
  const token: RefreshToken = { value: pair.slice(REFRESH_COOKIE.length + 1) };

  for (const attribute of attributes) {
    const [key, ...rest] = attribute.split("=");
    const value = rest.join("=");

    if (key.toLowerCase() === "max-age" && Number.isFinite(Number(value))) {
      token.maxAge = Number(value);
    } else if (key.toLowerCase() === "expires" && token.maxAge === undefined && !Number.isNaN(Date.parse(value))) {
      token.maxAge = Math.floor((Date.parse(value) - Date.now()) / 1000);
    }
  }

  return token.value ? token : null;
}

// The backend does not return the access token lifetime, so read `exp` from the JWT.
function readAccessExpiry(accessToken: string) {
  try {
    const payload = JSON.parse(Buffer.from(accessToken.split(".")[1], "base64url").toString());

    if (typeof payload.exp === "number") return payload.exp * 1000;
  } catch {
    // fall through
  }

  return Date.now() + DEFAULT_ACCESS_TTL_MS;
}

/** The session cookies live as long as the refresh token; the access token is renewed via `EXPIRES_COOKIE`. */
export async function createSession(
  { accessToken, user }: LoginResponse,
  refreshToken: RefreshToken | null,
  { remember }: SessionOptions = {},
) {
  const cookieStore = await cookies();

  const persist = remember ?? cookieStore.get(REMEMBER_COOKIE)?.value !== "0";

  const options = {
    httpOnly: true,
    secure: cookieSecure,
    sameSite: "lax",
    path: "/",
    ...(persist && refreshToken?.maxAge ? { maxAge: refreshToken.maxAge } : {}),
  } as const;

  cookieStore.set(SESSION_COOKIE, accessToken, options);
  cookieStore.set(EXPIRES_COOKIE, String(readAccessExpiry(accessToken)), { ...options, httpOnly: false });
  cookieStore.set(ROLE_COOKIE, user.role, options);

  if (refreshToken) {
    cookieStore.set(REFRESH_COOKIE, refreshToken.value, { ...options, path: REFRESH_PATH });
  }

  if (remember === false) {
    cookieStore.set(REMEMBER_COOKIE, "0", { ...options, maxAge: undefined });
  } else if (remember === true) {
    cookieStore.delete(REMEMBER_COOKIE);
  }
}

export async function getSession() {
  const cookieStore = await cookies();

  return cookieStore.get(SESSION_COOKIE)?.value ?? null;
}

export async function requireSession() {
  const token = await getSession();

  if (!token) throw new ApiError(401, "UNAUTHENTICATED", "Authentication required.");

  return token;
}

export async function getRole() {
  const cookieStore = await cookies();

  return cookieStore.get(ROLE_COOKIE)?.value ?? null;
}

export async function getRefreshToken() {
  const cookieStore = await cookies();

  return cookieStore.get(REFRESH_COOKIE)?.value ?? null;
}

export async function deleteSession() {
  const cookieStore = await cookies();

  cookieStore.delete(SESSION_COOKIE);
  cookieStore.delete(EXPIRES_COOKIE);
  cookieStore.delete(ROLE_COOKIE);
  cookieStore.delete(REMEMBER_COOKIE);
  cookieStore.delete({ name: REFRESH_COOKIE, path: REFRESH_PATH });
}
