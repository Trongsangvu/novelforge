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

export type RefreshToken = { value: string; maxAge?: number; };

type SessionOptions = {
  remember?: boolean;
};

export function readRefreshToken(headers: Headers): RefreshToken | null {
  const cookie = headers.getSetCookie().find((value) => value.startsWith(`${REFRESH_COOKIE}=`));

  if (!cookie) return null;

  const [pair, ...attributes] = cookie.split(";").map((part) => {
    return part.trim();
  });

  const tokenValue = pair.slice(REFRESH_COOKIE.length + 1);

  if (!tokenValue) {
    return null;
  }

  const token: RefreshToken = {
    value: tokenValue,
  };

  for (const attribute of attributes) {
    const [key, ...parts] = attribute.split("=");
    const normalizedKey = key.toLowerCase();
    const value = parts.join("=");

    if (normalizedKey === "max-age") {
      const maxAge = Number(value);

      if (Number.isFinite(maxAge)) {
        token.maxAge = maxAge;
      }

      continue;
    }

    if (normalizedKey === "expires" && token.maxAge === undefined) {
      const expiresAt = Date.parse(value);

      if (!Number.isNaN(expiresAt)) {
        token.maxAge = Math.floor((expiresAt - Date.now()) / 1000);
      }
    }
  }

  return token;
}

function readAccessExpiry(accessToken: string) {
  try {
    const payload = JSON.parse(Buffer.from(accessToken.split(".")[1], "base64url").toString());

    if (typeof payload.exp === "number") return payload.exp * 1000;
  } catch {
    // fall through
  }

  return Date.now() + DEFAULT_ACCESS_TTL_MS;
}

export async function createSession(
  { accessToken, user }: LoginResponse,
  refreshToken: RefreshToken | null,
  { remember }: SessionOptions = {},
) {
  const cookieStore = await cookies();

  const persist = remember ?? cookieStore.get(REMEMBER_COOKIE)?.value !== "0";

  const cookieOptions = {
    httpOnly: true,
    secure: cookieSecure,
    sameSite: "lax",
    path: "/",
    ...(persist && refreshToken?.maxAge ? { maxAge: refreshToken.maxAge } : {}),
  } as const;

  cookieStore.set(SESSION_COOKIE, accessToken, cookieOptions);
  cookieStore.set(EXPIRES_COOKIE, String(readAccessExpiry(accessToken)), { ...cookieOptions, httpOnly: false });
  cookieStore.set(ROLE_COOKIE, user.role, cookieOptions);

  if (refreshToken) {
    cookieStore.set(REFRESH_COOKIE, refreshToken.value, { ...cookieOptions, path: REFRESH_PATH });
  }

  if (remember === false) {
    cookieStore.set(REMEMBER_COOKIE, "0", { ...cookieOptions, maxAge: undefined });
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
