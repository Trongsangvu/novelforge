import { language } from "@/configs/language";
import { cn } from "@/lib/utils/cn";

const { strength: t } = language.auth.register;

/** 1–4: under 8 characters is always 1, then one step per kind of character. */
function getScore(password: string) {
  if (password.length < 8) return 1;

  const kinds = [/\p{Ll}/u, /\p{Lu}/u, /\d/, /[^\p{L}\d]/u].filter((kind) => kind.test(password));

  return Math.min(4, 1 + kinds.length);
}

export function PasswordStrength({ password }: { password: string }) {
  if (!password) return null;

  const score = getScore(password);
  const advice = password.length < 8 ? t.tooShort : score < 4 ? t.improve : null;

  return (
    <div className="mt-2 flex flex-col gap-1.5">
      <div aria-hidden className="grid grid-cols-4 gap-1">
        {[1, 2, 3, 4].map((step) => (
          <span key={step} className={cn("h-0.5 rounded-full bg-white/10", step <= score && "bg-[#F5B82E]")} />
        ))}
      </div>
      <p aria-live="polite" className="text-[11px] text-[#F5B82E]">
        {t.label}: {t.levels[score - 1]}
        {advice && ` · ${advice}`}
      </p>
    </div>
  );
}
