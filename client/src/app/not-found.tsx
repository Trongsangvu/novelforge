import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";

import mark from "@/assets/brand/mark.svg";

export const metadata: Metadata = {
  title: "Không tìm thấy trang",
};

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-24 text-center">
      <Image
        src={mark}
        alt=""
        width={64}
        height={64}
        priority
      />

      <p className="font-mono text-sm font-medium tracking-widest text-zinc-500 dark:text-zinc-400">
        404
      </p>

      <h1 className="text-3xl font-semibold tracking-tight">
        Không tìm thấy trang
      </h1>

      <p className="max-w-md text-base leading-7 text-zinc-600 dark:text-zinc-400">
        Trang bạn tìm không tồn tại, đã bị xóa hoặc truyện chưa được xuất bản.
      </p>

      <Link
        href="/"
        className="inline-flex h-11 items-center justify-center rounded-full bg-[#F5B82E] px-6 text-sm font-semibold text-[#0B0A0D] transition-colors hover:bg-[#e0a720] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5B82E]"
      >
        Về trang chủ
      </Link>
    </main>
  );
}
