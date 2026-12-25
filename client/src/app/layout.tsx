import { Toaster } from "@/components/ui/toaster";
import { geistMono, geistSans, notoSerif } from "@/configs/fonts";
import SessionRefresher from "@/features/auth/components/session-refresher";
import { getSiteUrl } from "@/lib/seo";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: getSiteUrl(),
  title: {
    default: "novelforge",
    template: "%s · novelforge",
  },
  description: "Đọc truyện Trung dịch Việt: truyện mới cập nhật, bảng xếp hạng và tủ truyện cá nhân.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${notoSerif.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <SessionRefresher />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
