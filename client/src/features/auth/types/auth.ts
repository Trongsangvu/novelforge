export type RegisterRequest = {
  displayName: string;
  email: string;
  password: string;
};

export type LoginRequest = {
  email: string;
  password: string;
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

export type LoginResponse = {
  accessToken: string;
  user: AuthUser;
};

export type LoginResult = {
  user: AuthUser;
};

export type AcceptedResponse = {
  accepted: true;
};
