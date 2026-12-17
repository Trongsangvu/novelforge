import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { authService } from "@/features/auth/services/auth-service";
import { isApiError } from "@/lib/api/error";

import { getSession } from "./session";

export const getCurrentUser = cache(async () => {
  const token = await getSession();

  if (!token) return null;

  try {
    const { body } = await authService.me(token);

    return body.data.user;
  } catch (error) {
    if (isApiError(error) && error.isUnauthorized) return null;

    throw error;
  }
});

function redirectToClearSession(): never {
  redirect("/api/auth/clear-session");
}

export async function requireUser() {
  const user = await getCurrentUser();

  if (user) return user;

  return redirectToClearSession();
}

/** Run a backend call with the session token; a 401 clears the session and sends the user to login. */
export async function withSession<T>(run: (token: string) => Promise<T>): Promise<T> {
  const token = await getSession();

  if (!token) return redirectToClearSession();

  try {
    return await run(token);
  } catch (error) {
    if (isApiError(error) && error.isUnauthorized) return redirectToClearSession();

    throw error;
  }
}
