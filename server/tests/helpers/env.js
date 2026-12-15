// Import this first in a test file: config is validated once, at the first import of configs/constants.js.
Object.assign(process.env, {
  NODE_ENV: "test",
  LOG_LEVEL: "silent",
  WEB_ORIGIN: "http://localhost:3000",
  DATABASE_URL: "postgresql://u:p@127.0.0.1:5432/test",
  REDIS_URL: "redis://127.0.0.1:6379",
  JWT_ACCESS_SECRET: "a".repeat(32),
  JWT_REFRESH_SECRET: "b".repeat(32),
  R2_ACCOUNT_ID: "acc",
  R2_ACCESS_KEY_ID: "key",
  R2_SECRET_ACCESS_KEY: "secret",
  R2_BUCKET: "novelforge",
  R2_PUBLIC_URL: "https://cdn.example.com",
});
