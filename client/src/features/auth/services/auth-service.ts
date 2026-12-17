import { endpoints } from "@/configs/api";
import { apiFetch, type ApiFetchInit } from "@/lib/api/fetch";
import type { ApiResponse } from "@/lib/api/response";

import type {
  AcceptedResponse,
  AuthUser,
  GoogleLoginRequest,
  LoginRequest,
  LoginResponse,
  LoginResult,
} from "../types/auth";

export const authService = {
  login({ email, password }: LoginRequest) {
    return apiFetch<ApiResponse<LoginResponse>>(endpoints.auth.login, {
      method: "POST",
      body: { email, password },
    });
  },

  loginWithGoogle({ idToken }: GoogleLoginRequest) {
    return apiFetch<ApiResponse<LoginResponse>>(endpoints.auth.google, {
      method: "POST",
      body: { idToken },
    });
  },

  refresh(init?: ApiFetchInit) {
    return apiFetch<ApiResponse<LoginResponse>>(endpoints.auth.refresh, {
      method: "POST",
      ...init
    });
  },

  logout(init?: ApiFetchInit) {
    return apiFetch<ApiResponse<{ loggedOut: true; }>>(endpoints.auth.logout, {
      method: "POST",
      ...init
    });
  },

  me(token: string) {
    return apiFetch<ApiResponse<{ user: AuthUser; }>>(endpoints.auth.me, {
      method: "GET"
    }, token);
  },

  signIn(data: LoginRequest) {
    return apiFetch<ApiResponse<LoginResult>>(endpoints.auth.login, {
      method: "POST",
      body: data
    });
  },

  signInWithGoogle(data: GoogleLoginRequest) {
    return apiFetch<ApiResponse<LoginResult>>(endpoints.auth.google, {
      method: "POST",
      body: data
    });
  },

  renewSession() {
    return apiFetch<ApiResponse<AcceptedResponse>>(endpoints.auth.refresh, { method: "POST" });
  },

  signOut() {
    return apiFetch<ApiResponse<AcceptedResponse>>(endpoints.auth.logout, { method: "POST" });
  },
};
