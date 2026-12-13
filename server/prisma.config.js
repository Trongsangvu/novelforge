import { defineConfig, env } from "prisma/config";

import { loadEnvFiles } from "./configs/env-file.js";

loadEnvFiles();

export default defineConfig({
  schema: "./prisma/schema",
  migrations: { path: "./prisma/migrations" },
  datasource: { url: env("DATABASE_URL") },
});
