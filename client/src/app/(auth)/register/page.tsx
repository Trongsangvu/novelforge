import type { Metadata } from "next";

import { routes } from "@/configs/routes";
import { RegisterForm } from "@/features/auth/components/register-form";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Tạo tài khoản",
  path: routes.auth.register,
  noIndex: true,
});

export default function RegisterPage() {
  return <RegisterForm />;
}
