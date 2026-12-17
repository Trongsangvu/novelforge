import { authService } from "@/features/auth/services/auth-service";
import type { GoogleLoginRequest, LoginResult } from "@/features/auth/types/auth";
import { errorResponse, successResponse } from "@/lib/api/response";
import { createSession, readRefreshToken } from "@/lib/auth/session";

export async function POST(request: Request) {
  try {
    const { remember, ...values }: GoogleLoginRequest = (await request.json()) ?? {};

    const { body, headers } = await authService.loginWithGoogle(values);

    await createSession(body.data, readRefreshToken(headers), { remember: remember !== false });

    return successResponse<LoginResult>({ user: body.data.user });
  } catch (error) {
    return errorResponse(error);
  }
}
