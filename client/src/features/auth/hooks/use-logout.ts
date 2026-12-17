"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { routes } from "@/configs/routes";

import { authService } from "../services/auth-service";

export function useLogout() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const logout = async () => {
    setPending(true);

    try {
      await authService.signOut();
    } catch {
      setPending(false);
      return;
    }

    router.push(routes.home);
    router.refresh();
  };

  return { logout, pending };
}
