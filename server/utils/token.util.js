import { createHash, randomBytes } from "crypto";

/** Opaque random token (refresh / password reset). Only its hash is stored. */
export const generateToken = () => randomBytes(32).toString("base64url");

export const hashToken = (token) => {
  return createHash("sha256").update(token).digest("hex");
};

const UNIT_MS = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };

/** "15m" | "30d" | "90s" | "12h" -> milliseconds. */
export const durationToMs = (value) => {
  const match = /^(\d+)([smhd])$/.exec(value);
  if (!match)
    throw new Error(`Invalid duration "${value}" (use e.g. 15m, 12h, 30d)`);
  return Number(match[1]) * UNIT_MS[match[2]];
};

export const addMs = (date, ms) => new Date(date.getTime() + ms);
