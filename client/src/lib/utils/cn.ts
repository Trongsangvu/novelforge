type ClassValue = string | number | bigint | boolean | null | undefined;

/** Join class names, skipping falsy values. */
export function cn(...classes: ClassValue[]) {
  return classes.filter(Boolean).join(" ");
}
