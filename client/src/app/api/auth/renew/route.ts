import { NextResponse } from "next/server";

import { authService } from "@/features/auth/services/auth-service";
import { ApiError, isApiError } from "@/lib/api/error";
import { errorResponse } from "@/lib/api/response";
import { REFRESH_COOKIE } from "@/lib/auth/cookies";
import { getOrigin, loginPath, NEXT_PARAM, safeNextPath } from "@/lib/auth/redirect";
import { createSession, deleteSession, getRefreshToken, readRefreshToken } from "@/lib/auth/session";

export async function GET(request: Request) {
  const origin = process.env.SITE_URL ? new URL(process.env.SITE_URL).origin : new URL(request.url).origin;
  const next = safeNextPath(new URL(request.url).searchParams.get(NEXT_PARAM));

  const redirectTo = (path: string) => NextResponse.redirect(new URL(path, origin));

  try {
    const refreshToken = await getRefreshToken();

    if (!refreshToken) {
      await deleteSession();

      return redirectTo(loginPath(next));
    }

    const { body, headers } = await authService.refresh({
      headers: { Cookie: `${REFRESH_COOKIE}=${refreshToken}`, Origin: getOrigin(request) },
    });

    const nextRefreshToken = readRefreshToken(headers);

    if (!nextRefreshToken) {
      throw new ApiError(502, "BAD_GATEWAY", "Refresh token missing from backend response.");
    }

    await createSession(body.data, nextRefreshToken);

    return redirectTo(next);
  } catch (error) {
    if (isApiError(error) && error.isUnauthorized) {
      await deleteSession();

      return redirectTo(loginPath(next));
    }

    return errorResponse(error);
  }
}
