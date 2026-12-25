import { authService } from "@/features/auth/services/auth-service";
import type { LoginResult, RegisterRequest } from "@/features/auth/types/auth";
import { errorResponse, successResponse } from "@/lib/api/response";
import { createSession, readRefreshToken } from "@/lib/auth/session";

export async function POST(request: Request) {
  try {
    const values: RegisterRequest = (await request.json()) ?? {};

    const { body, headers } = await authService.register(values);

    await createSession(body.data, readRefreshToken(headers), { remember: true });

    return successResponse<LoginResult>({ user: body.data.user }, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
