"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { isApiError } from "@/lib/api/error";
import { EXPIRES_COOKIE } from "@/lib/auth/cookies";

import { authService } from "../services/auth-service";

const LOCK_NAME = "nf-refresh";
const MARGIN_MS = 60_000; // renew this long before the access token expires
const RETRY_MS = 30_000;
const MAX_RETRIES = 3;

const readExpiresAt = () => {
  const value = document.cookie.split("; ").find((cookie) => cookie.startsWith(`${EXPIRES_COOKIE}=`));
  const expiresAt = Number(value?.split("=")[1]);

  return Number.isFinite(expiresAt) && expiresAt > 0 ? expiresAt : null;
};

const isFresh = () => {
  const expiresAt = readExpiresAt();

  return expiresAt !== null && expiresAt - Date.now() > MARGIN_MS;
};

/** Keeps the access token fresh while a tab is open. Renders nothing. */
const SessionRefresher = () => {
  const router = useRouter();
  const routerRef = useRef(router);

  useEffect(() => {
    routerRef.current = router;
  });

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let retries = 0;
    let stopped = false;

    // Another tab may already have renewed the token while this one waited for the lock.
    const refresh = async () => {
      if (stopped || isFresh()) return;

      await authService.renewSession();
    };

    const renew = async () => {
      try {
        if (navigator.locks) {
          await navigator.locks.request(LOCK_NAME, refresh);
        } else {
          await refresh();
        }

        if (stopped) return;

        retries = 0;
        schedule();
      } catch (error) {
        if (stopped) return;

        if (isApiError(error) && error.isUnauthorized) {
          stopped = true;
          routerRef.current.refresh(); // proxy.ts sends the user to login
          return;
        }

        if (retries < MAX_RETRIES) {
          retries += 1;
          schedule(RETRY_MS);
        }
      }
    };

    function schedule(delay?: number) {
      clearTimeout(timer);

      const expiresAt = readExpiresAt();

      if (stopped || expiresAt === null) return;

      timer = setTimeout(renew, delay ?? Math.max(expiresAt - Date.now() - MARGIN_MS, 0));
    }

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        retries = 0;
        schedule();
      }
    };

    schedule();
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return null;
};

export default SessionRefresher;
