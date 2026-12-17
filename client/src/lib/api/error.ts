export type ApiErrorDetail = {
  path?: string;
  message?: string;
};

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "TOKEN_INVALID"
  | "UNAUTHENTICATED"
  | "INVALID_CREDENTIALS"
  | "GOOGLE_TOKEN_INVALID"
  | "ACCOUNT_LOCKED"
  | "ORIGIN_NOT_ALLOWED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "UNSUPPORTED_SOURCE"
  | "RATE_LIMITED"
  | "PAYLOAD_TOO_LARGE"
  | "GOOGLE_LOGIN_DISABLED"
  | "STORAGE_NOT_CONFIGURED"
  | "INTERNAL_ERROR"
  | "NETWORK_ERROR"
  | "UNKNOWN_ERROR";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ApiErrorCode | (string & {}),
    message: string,
    public readonly details: ApiErrorDetail[] = [],
    public readonly requestId?: string,
    public readonly retryAfter?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }

  get isUnauthorized() {
    return this.status === 401;
  }

  get isForbidden() {
    return this.status === 403;
  }

  get isNotFound() {
    return this.status === 404;
  }

  get isConflict() {
    return this.status === 409;
  }

  get isValidation() {
    return this.code === "VALIDATION_ERROR";
  }

  get isRateLimited() {
    return this.status === 429;
  }

  get fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {};

    for (const { path, message } of this.details) {
      if (path && message && !(path in out)) out[path] = message;
    }

    return out;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export async function toApiError(response: Response): Promise<ApiError> {
  const requestId = response.headers.get("X-Request-Id") ?? undefined;
  const retryHeader = Number(response.headers.get("Retry-After"));
  const retryAfter = Number.isFinite(retryHeader) && retryHeader > 0 ? retryHeader : undefined;

  try {
    const error = (await response.json())?.error;

    return new ApiError(
      response.status,
      error?.code ?? "UNKNOWN_ERROR",
      error?.message || "An unexpected error occurred.",
      Array.isArray(error?.details) ? error.details : [],
      requestId,
      retryAfter,
    );
  } catch {
    return new ApiError(
      response.status,
      "UNKNOWN_ERROR",
      "An unexpected error occurred.",
      [],
      requestId,
      retryAfter,
    );
  }
}
