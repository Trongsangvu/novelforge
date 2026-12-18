import { language } from "@/configs/language";
import { isApiError } from "@/lib/api/error";

const { errors: e } = language.auth;

export function describeAuthError(error: unknown) {
  if (!isApiError(error)) {
    return e.generic;
  }

  switch (error.code) {
    case "INVALID_CREDENTIALS":
      return e.invalidCredentials;
    case "ACCOUNT_LOCKED":
      return e.accountLocked;
    case "RATE_LIMITED":
      return e.rateLimited(error.retryAfter);
    case "GOOGLE_TOKEN_INVALID":
      return e.googleTokenInvalid;
    case "GOOGLE_LOGIN_DISABLED":
      return e.googleLoginDisabled;
    case "NETWORK_ERROR":
      return e.network;
    default:
      return error.message;
  }
}