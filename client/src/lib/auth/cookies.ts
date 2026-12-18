export const SESSION_COOKIE = "nf_session"; // access token (JWT)
export const EXPIRES_COOKIE = "nf_expires_at"; // access token expiry (ms), readable by the browser
export const ROLE_COOKIE = "nf_role"; // navigation only; the backend enforces authorization
export const REMEMBER_COOKIE = "nf_remember"; // "0" → session-only cookies
export const REFRESH_COOKIE = "nf_refresh";

export const cookieSecure = process.env.COOKIE_SECURE
  ? process.env.COOKIE_SECURE === "true"
  : process.env.NODE_ENV === "production";
