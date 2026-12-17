import "server-only";
import { isApiError } from "./error";


export function logError(message: string, error: unknown) {
  if (isApiError(error)) {
    console.error(`[error] ${message}`, {
      status: error.status,
      code: error.code,
      requestId: error.requestId,
    });

    return;
  }

  console.error(`[error] ${message}`, error);
}
