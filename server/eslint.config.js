import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import globals from "globals";

export default defineConfig([
  { ignores: ["node_modules/**", "prisma/migrations/**", ".yarn/**"] },
  {
    files: ["**/*.{js,mjs,cjs}"],
    plugins: { js },
    extends: ["js/recommended"],
    languageOptions: { globals: globals.node },
    rules: {
      "no-unused-vars": [
        "warn",
        { varsIgnorePattern: "^_", argsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
    },
  },

  // ---- Hard architecture guardrails (docs/AGENTS.md). Violations fail CI. ----
  {
    files: ["**/*.js"],
    ignores: ["scripts/**", "tests/**", "configs/constants.js"],
    rules: { "no-console": "error" },
  },
  {
    files: ["**/*.js"],
    ignores: ["integrations/ai/**", "integrations/sources/fetchers/browser.fetcher.js"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["openai", "@anthropic-ai/*", "@google/*", "ollama"], message: "AI SDK chỉ được import trong integrations/ai/." },
            { group: ["playwright", "playwright-*"], message: "Playwright chỉ được import trong integrations/sources/fetchers/browser.fetcher.js." },
          ],
        },
      ],
    },
  },
  {
    files: ["controllers/**/*.js", "routes/**/*.js"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["**/prisma-client.js", "@prisma/*", "**/prisma/**"], message: "Controller/route không gọi Prisma, đi qua service." },
            { group: ["openai", "@anthropic-ai/*", "@google/*", "ollama", "playwright", "playwright-*"], message: "Không import SDK AI/Playwright ở đây." },
          ],
        },
      ],
    },
  },
  {
    files: ["services/**/*.js"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["express", "**/controllers/*", "**/routes/*", "**/middlewares/*"], message: "Service không biết HTTP." },
            { group: ["openai", "@anthropic-ai/*", "@google/*", "ollama", "playwright", "playwright-*"], message: "Gọi AI qua integrations/ai/index.js; Playwright chỉ ở browser.fetcher.js." },
          ],
        },
      ],
    },
  },
]);
