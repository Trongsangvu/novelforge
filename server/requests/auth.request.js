import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
const newPassword = z.string().min(8, "Mật khẩu tối thiểu 8 ký tự").max(128);
const empty = z.object({}).optional();

export const registerRequest = z.object({
  body: z.object({
    email,
    password: newPassword,
    displayName: z.string().trim().min(1).max(60),
  }),
  query: empty,
  params: empty,
});

export const loginRequest = z.object({
  body: z.object({ email, password: z.string().min(1).max(128) }),
  query: empty,
  params: empty,
});

export const googleLoginRequest = z.object({
  body: z.object({ idToken: z.string().min(20).max(4096) }),
  query: empty,
  params: empty,
});

export const forgotPasswordRequest = z.object({
  body: z.object({ email }),
  query: empty,
  params: empty,
});

export const resetPasswordRequest = z.object({
  body: z.object({ token: z.string().min(20).max(200), password: newPassword }),
  query: empty,
  params: empty,
});
