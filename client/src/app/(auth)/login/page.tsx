import type { Metadata } from "next";

import { routes } from "@/configs/routes";
import { LoginForm } from "@/features/auth/components/login-form";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Đăng nhập",
  path: routes.auth.login,
  noIndex: true,
});

export default function LoginPage() {
  return <LoginForm />;
}
