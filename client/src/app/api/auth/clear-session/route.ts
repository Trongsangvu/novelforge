import { NextResponse } from "next/server";

import { routes } from "@/configs/routes";
import { deleteSession } from "@/lib/auth/session";

export async function GET(request: Request) {
  await deleteSession();

  return NextResponse.redirect(new URL(routes.auth.login, request.url));
}
