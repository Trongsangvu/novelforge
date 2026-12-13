import { existsSync } from "fs";
import { resolve } from "path";

export const loadEnvFiles = () => {
  const nodeEnv = process.env.NODE_ENV || "development";

  for (const name of [`.env.${nodeEnv}`, ".env"]) {
    const path = resolve(name);
    if (existsSync(path)) process.loadEnvFile(path);
  }
};
