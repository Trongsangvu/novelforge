import { authService } from "@/features/auth/services/auth-service";
import type { AcceptedResponse } from "@/features/auth/types/auth";
import { ApiError, isApiError } from "@/lib/api/error";
import { errorResponse, successResponse } from "@/lib/api/response";
import { REFRESH_COOKIE } from "@/lib/auth/cookies";
import { getOrigin } from "@/lib/auth/redirect";
import { createSession, deleteSession, getRefreshToken, readRefreshToken } from "@/lib/auth/session";

export async function POST(request: Request) {
  try {
    const refreshToken = await getRefreshToken();

    if (!refreshToken) throw new ApiError(401, "UNAUTHENTICATED", "Authentication required.");

    const { body, headers } = await authService.refresh({
      headers: { Cookie: `${REFRESH_COOKIE}=${refreshToken}`, Origin: getOrigin(request) },
    });

    const nextRefreshToken = readRefreshToken(headers);

    if (!nextRefreshToken) {
      throw new ApiError(502, "BAD_GATEWAY", "Refresh token missing from backend response.");
    }

    await createSession(body.data, nextRefreshToken);

    return successResponse<AcceptedResponse>({ accepted: true });
  } catch (error) {
    if (isApiError(error) && error.isUnauthorized) await deleteSession();

    return errorResponse(error);
  }
}
