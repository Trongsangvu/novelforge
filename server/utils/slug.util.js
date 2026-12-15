const MAX_LENGTH = 80;

// "Kiếm Khách Phương Bắc" -> "kiem-khach-phuong-bac". Falls back to `fallback` when nothing is left.
export const slugify = (text, fallback = "truyen") => {
  const slug = text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, MAX_LENGTH)
    .replace(/^-+|-+$/g, "");

  return slug || fallback;
};

// First of `base`, `base-2`, `base-3`... that is not in `taken` (a Set of slugs).
export const pickFreeSlug = (base, taken) => {
  if (!taken.has(base)) return base;
  for (let n = 2; ; n += 1) {
    if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
  }
};
