import { authService } from "@/features/auth/services/auth-service";
import type { AcceptedResponse } from "@/features/auth/types/auth";
import { logError } from "@/lib/api/logger";
import { successResponse } from "@/lib/api/response";
import { REFRESH_COOKIE } from "@/lib/auth/cookies";
import { getOrigin } from "@/lib/auth/redirect";
import { deleteSession, getRefreshToken } from "@/lib/auth/session";

export async function POST(request: Request) {
  const refreshToken = await getRefreshToken();

  if (refreshToken) {
    try {
      await authService.logout({
        headers: { Cookie: `${REFRESH_COOKIE}=${refreshToken}`, Origin: getOrigin(request) },
      });
    } catch (error) {
      logError("Backend logout failed", error);
    }
  }

  await deleteSession();

  return successResponse<AcceptedResponse>({ accepted: true });
}
