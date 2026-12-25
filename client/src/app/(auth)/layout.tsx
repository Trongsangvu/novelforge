import Image from "next/image";
import Link from "next/link";

import logo from "@/assets/brand/logo-dark.svg";
import { routes } from "@/configs/routes";
import { AuthShowcase } from "@/features/auth/components/auth-showcase";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="dark relative flex min-h-screen flex-1 bg-[#0B0A0D] text-white">
      <Link
        href={routes.home}
        className="absolute left-8 top-8 z-20"
        aria-label="novelforge"
      >
        <Image
          src={logo}
          alt="novelforge"
          width={150}
          height={32}
          priority
        />
      </Link>

      {/* Temporary: replace with the auth background once its design is ready. */}
      <AuthShowcase />

      <main className="flex flex-1 items-center justify-center px-6 py-24">{children}</main>
    </div>
  );
}
