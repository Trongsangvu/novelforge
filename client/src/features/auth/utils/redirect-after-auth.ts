import { flashSuccess } from "@/components/ui/toaster";
import { NEXT_PARAM, safeNextPath } from "@/lib/auth/redirect";

/** Full page load to `?next=` (set by proxy.ts), showing `message` once there. */
export function redirectAfterAuth(message: string) {
  flashSuccess(message);

  // Read on the client only so the auth pages themselves stay static.
  window.location.assign(safeNextPath(new URLSearchParams(window.location.search).get(NEXT_PARAM)));
}
