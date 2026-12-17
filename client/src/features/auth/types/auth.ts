export type LoginRequest = {
  email: string;
  password: string;
  /** false → cookies are dropped when the browser closes. Handled by the route handler, not the backend. */
  remember?: boolean;
};

export type GoogleLoginRequest = {
  idToken: string;
  remember?: boolean;
};

export type AuthUser = {
  id: string;
  email: string;
  displayName: string;
  role: "ADMIN" | "EDITOR" | "TRANSLATOR" | "READER";
};

/** Backend response of /auth/login, /auth/google and /auth/refresh. Never sent to the browser. */
export type LoginResponse = {
  accessToken: string;
  user: AuthUser;
};

/** What this app's own /api/auth/login|google route handlers return to the browser. */
export type LoginResult = {
  user: AuthUser;
};

export type AcceptedResponse = {
  accepted: true;
};
