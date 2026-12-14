import { z } from "zod";

import { aiProviderKeys } from "./enums.js";
import { loadEnvFiles } from "./env-file.js";

// Load .env.<NODE_ENV> / .env, validate once, exit on invalid values.
loadEnvFiles();

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().default(4000),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  WEB_ORIGIN: z
    .url()
    .refine((v) => new URL(v).origin === v, "must be an origin without a path"),
  DATABASE_URL: z
    .string()
    .regex(/^postgres(ql)?:\/\//, "must be a postgresql:// URL"),
  REDIS_URL: z.string().regex(/^rediss?:\/\//, "must be a redis:// URL"),
  JWT_ACCESS_SECRET: z.string().min(32, "must be at least 32 characters"),
  JWT_REFRESH_SECRET: z.string().min(32, "must be at least 32 characters"),
  JWT_ACCESS_TTL: z.string().min(2).default("15m"),
  JWT_REFRESH_TTL: z.string().min(2).default("30d"),
  R2_ACCOUNT_ID: z.string().min(1).optional(),
  R2_ACCESS_KEY_ID: z.string().min(1).optional(),
  R2_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  R2_BUCKET: z.string().min(1).default("novelforge"),
  R2_PUBLIC_URL: z.url().optional(),
  GEMINI_API_KEY: z.string().min(1).optional(),
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  OPENAI_API_KEY: z.string().min(1).optional(),
  OLLAMA_BASE_URL: z.url().default("http://localhost:11434"),
  AI_DEFAULT_PROVIDER: z.enum(aiProviderKeys).default("gemini"),
  AI_FALLBACK_PROVIDERS: z
    .string()
    .default("")
    .transform((v) =>
      v
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.enum(aiProviderKeys))),
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_SECURE: z.enum(["true", "false"]).default("false"),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASSWORD: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(3).default("novelforge <no-reply@localhost>"),
  SEED_ADMIN_EMAIL: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email().max(254))
    .optional(),
  SEED_ADMIN_PASSWORD: z.string().min(12).max(128).optional(),
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  SENTRY_DSN: z.url().optional(),
});

const raw = Object.fromEntries(
  Object.entries(process.env).filter(([, value]) => value !== ""),
);
const parsed = envSchema.safeParse(raw);

if (!parsed.success) {
  console.error("[Config] Invalid environment variables:");
  parsed.error.issues.forEach((issue) =>
    console.error(`  - ${issue.path.join(".")}: ${issue.message}`),
  );
  process.exit(1);
}

const env = parsed.data;

const deepFreeze = (obj) => {
  Object.values(obj).forEach(
    (value) => typeof value === "object" && value !== null && deepFreeze(value),
  );
  return Object.freeze(obj);
};

export const config = deepFreeze({
  env: env.NODE_ENV,
  isProduction: env.NODE_ENV === "production",
  port: env.PORT,
  trustProxyHops: env.TRUST_PROXY_HOPS,
  logLevel: env.LOG_LEVEL,
  webOrigin: env.WEB_ORIGIN,
  databaseUrl: env.DATABASE_URL,
  redisUrl: env.REDIS_URL,
  auth: {
    accessSecret: env.JWT_ACCESS_SECRET,
    refreshSecret: env.JWT_REFRESH_SECRET,
    accessTtl: env.JWT_ACCESS_TTL,
    refreshTtl: env.JWT_REFRESH_TTL,
  },
  r2: {
    accountId: env.R2_ACCOUNT_ID,
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    bucket: env.R2_BUCKET,
    publicUrl: env.R2_PUBLIC_URL,
  },
  ai: {
    geminiApiKey: env.GEMINI_API_KEY,
    anthropicApiKey: env.ANTHROPIC_API_KEY,
    openaiApiKey: env.OPENAI_API_KEY,
    ollamaBaseUrl: env.OLLAMA_BASE_URL,
    defaultProvider: env.AI_DEFAULT_PROVIDER,
    fallbackProviders: env.AI_FALLBACK_PROVIDERS,
  },
  smtp: {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE === "true",
    user: env.SMTP_USER,
    password: env.SMTP_PASSWORD,
    from: env.EMAIL_FROM,
  },
  seedAdmin: {
    email: env.SEED_ADMIN_EMAIL,
    password: env.SEED_ADMIN_PASSWORD,
  },
  google: { clientId: env.GOOGLE_CLIENT_ID },
  sentryDsn: env.SENTRY_DSN,
});
