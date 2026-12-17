export const roles = Object.freeze({
  admin: "ADMIN",
  editor: "EDITOR",
  translator: "TRANSLATOR",
  reader: "READER",
});

export const aiProviderKeys = Object.freeze([
  "gemini",
  "claude",
  "openai",
  "groq",
  "openrouter",
  "ollama",
  "vietphrase",
]);

// Queue names (see docs/SYSTEM_DESIGN.md, "Background jobs").
export const queueNames = Object.freeze({
  crawlNovel: "crawl-novel",
  crawlChapter: "crawl-chapter",
  translateChapter: "translate-chapter",
  checkNewChapters: "check-new-chapters",
  exportFile: "export-file",
  notify: "notify",
});

export const pagination = Object.freeze({
  defaultLimit: 20,
  maxLimit: 100,
});

export const novelStatuses = Object.freeze(["ONGOING", "COMPLETED", "PAUSED"]);

export const chapterStatuses = Object.freeze([
  "RAW",
  "TRANSLATING",
  "MACHINE_TRANSLATED",
  "EDITING",
  "REVIEW",
  "PUBLISHED",
]);

export const userStatuses = Object.freeze(["ACTIVE", "LOCKED"]);

export const publicSorts = Object.freeze(["updated", "popular"]);
export const rankingPeriods = Object.freeze({ day: 1, week: 7, month: 30 }); // days

export const termCategories = Object.freeze([
  "CHARACTER",
  "PLACE",
  "SECT",
  "SKILL",
  "ITEM",
  "TITLE",
  "OTHER",
]);
