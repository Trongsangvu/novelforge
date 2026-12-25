import { endpoints } from "@/configs/api";
import { apiFetch, type ApiFetchInit } from "@/lib/api/fetch";
import type { ApiResponse } from "@/lib/api/response";

import type {
  AuthUser,
  GoogleLoginRequest,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
} from "../types/auth";

export const authService = {
  register(data: RegisterRequest) {
    return apiFetch<ApiResponse<LoginResponse>>(endpoints.auth.register, {
      method: "POST",
      body: data,
    });
  },

  login(data: LoginRequest) {
    return apiFetch<ApiResponse<LoginResponse>>(endpoints.auth.login, {
      method: "POST",
      body: data,
    });
  },

  loginWithGoogle(data: GoogleLoginRequest) {
    return apiFetch<ApiResponse<LoginResponse>>(endpoints.auth.google, {
      method: "POST",
      body: data,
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

};
