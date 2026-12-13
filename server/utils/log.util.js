import pino from "pino";

import { config } from "../configs/constants.js";

const SENSITIVE_KEYS = [
  "password",
  "newPassword",
  "token",
  "accessToken",
  "refreshToken",
  "authorization",
  "cookie",
  "apiKey",
];

export const logger = pino({
  level: config.logLevel,
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: { level: (label) => ({ level: label }) },
  redact: {
    paths: SENSITIVE_KEYS.flatMap((key) => [key, `*.${key}`]),
    censor: "[REDACTED]",
  },
  transport:
    config.env === "development"
      ? {
          target: "pino-pretty",
          options: {
            translateTime: "SYS:yyyy-mm-dd HH:MM:ss",
            ignore: "pid,hostname,req,res,responseTime",
          },
        }
      : undefined,
});

export const logInfo = (message) => logger.info(message);

export const logWarn = (message) => logger.warn(message);

export const logError = (err, requestId) => {
  const bindings = requestId ? { err, reqId: requestId } : { err };
  logger.error(bindings, err instanceof Error ? err.message : "error");
};
