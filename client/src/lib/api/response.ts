import { NextResponse } from "next/server";

import { logError } from "./logger";
import { isApiError } from "./error";


export type ApiResponse<T> = {
  data: T;
};

export type ApiPaginationMeta = {
  nextCursor: string | null;
  limit: number;
};

export type ApiListResponse<T, M = ApiPaginationMeta> = {
  data: T[];
  meta: M;
};

export type ApiJobAccepted = {
  jobId: string;
  status: "QUEUED";
};

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details: { path?: string; message?: string; }[];
    requestId?: string;
  };
};

const noStoreHeaders = { "Cache-Control": "no-store" };

function createErrorResponse(
  status: number,
  code: string,
  message: string,
  details: ApiErrorBody["error"]["details"] = [],
  requestId?: string,
  headers?: Record<string, string>,
) {
  return NextResponse.json<ApiErrorBody>(
    { error: { code, message, details, requestId } },
    { status, headers: { ...noStoreHeaders, ...headers } },
  );
}

/** Success response, format `{ data }`. */
export function successResponse<T>(data: T, status = 200) {
  return NextResponse.json<ApiResponse<T>>({ data }, { status, headers: noStoreHeaders });
}

/** Error response, format `{ error: { code, message, details, requestId } }`. */
export function errorResponse(error: unknown) {
  if (isApiError(error)) {
    return createErrorResponse(
      error.status || 502,
      error.code,
      error.message,
      error.details,
      error.requestId,
      error.retryAfter ? { "Retry-After": String(error.retryAfter) } : undefined,
    );
  }

  // Malformed JSON request body.
  if (error instanceof SyntaxError) {
    return createErrorResponse(400, "VALIDATION_ERROR", "Invalid request");
  }

  // Avoid exposing internal error details to clients.
  logError("Unhandled route error", error);

  return createErrorResponse(500, "INTERNAL_ERROR", "Internal server error");
}
