import { language } from "@/configs/language";

const COVERS = [
  { title: "Kiếm Khách Phương Bắc", genre: "Kiếm hiệp", glyph: "剑", tone: "from-[#3a1a14] to-[#150c0b]", rotate: "-rotate-3" },
  { title: "Hoàng Hậu Thứ Bảy", genre: "Cung đấu", glyph: "后", tone: "from-[#2a1a33] to-[#120b16]", rotate: "rotate-2" },
  { title: "Thương Nhân Thời Loạn", genre: "Lịch sử", glyph: "商", tone: "from-[#3a2a12] to-[#17110a]", rotate: "-rotate-2" },
  { title: "Long Mạch Phương Đông", genre: "Huyền huyền", glyph: "龙", tone: "from-[#17301f] to-[#0b140e]", rotate: "rotate-3" },
  { title: "Thành Cổ Trong Sương", genre: "Huyền huyền", glyph: "雾", tone: "from-[#14223a] to-[#0a0f18]", rotate: "rotate-1" },
  { title: "Đêm Trăng Trường An", genre: "Lịch sử", glyph: "月", tone: "from-[#33281a] to-[#14100a]", rotate: "-rotate-1" },
];

export function AuthShowcase() {
  return (
    <div className="relative hidden flex-1 overflow-hidden border-r border-white/10 bg-[#0B0A0D] lg:flex">
      <div
        aria-hidden
        className="absolute inset-0 grid -translate-y-6 grid-cols-3 gap-5 p-8 opacity-60"
      >
        {COVERS.map((cover) => (
          <div
            key={cover.title}
            className={`relative flex aspect-3/4 flex-col justify-end overflow-hidden rounded-md bg-linear-to-b p-4 ${cover.tone} ${cover.rotate}`}
          >
            <span className="absolute right-3 top-0 font-serif text-8xl text-white/15">
              {cover.glyph}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#F5B82E]/70">
              {cover.genre}
            </span>
            <span className="font-serif text-base font-bold text-white/80">{cover.title}</span>
          </div>
        ))}
      </div>

      <div className="absolute inset-0 bg-linear-to-t from-[#0B0A0D] via-[#0B0A0D]/70 to-[#0B0A0D]/30" />

      <div className="relative z-10 flex flex-1 flex-col justify-end gap-3 p-10">
        <h2 className="max-w-sm font-serif text-3xl font-bold leading-snug text-white">
          {language.auth.showcase.headline}
        </h2>
        <p className="text-xs text-zinc-400">
          {language.auth.showcase.tagline}
        </p>
      </div>
    </div>
  );
}
