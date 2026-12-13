import { randomUUID } from "crypto";
import { pinoHttp } from "pino-http";
import { logger } from "../utils/log.util.js";

const REQUEST_ID_PATTERN = /^[\w.-]{8,128}$/;

const pathOf = (url = "") => {
  return url.split("?")[0];
};

/**
 * One log line per request: method, path (no query string), status, time, request id and,
 * once authentication has run, the user id and role. Bodies and headers are never logged.
 * A 5xx line carries the error stack (`res.err`, set by `Http.serverError`).
 */
const httpLogger = pinoHttp({
  logger,
  quietReqLogger: true,

  genReqId: (req, res) => {
    const incoming = req.get("x-request-id");
    const requestId =
      incoming && REQUEST_ID_PATTERN.test(incoming) ? incoming : randomUUID();

    res.setHeader("X-Request-Id", requestId);

    return requestId;
  },

  // Evaluated again when the response finishes, so `req.user` is known by then.
  customProps: (req) => {
    if (!req.user) {
      return {};
    }

    return {
      userId: req.user.id,
      role: req.user.role,
    };
  },

  serializers: {
    req: (req) => {
      return {
        method: req.method,
        path: pathOf(req.url),
      };
    },

    res: (res) => {
      return {
        statusCode: res.statusCode,
      };
    },
  },

  customLogLevel: (_req, res, err) => {
    if (err || res.err || res.statusCode >= 500) {
      return "error";
    }

    if (res.statusCode >= 400 || !res.writableEnded) {
      return "warn";
    }

    return "info";
  },

  customSuccessMessage: (req, res, ms) => {
    const status = res.writableEnded ? res.statusCode : "aborted";

    return `${req.method} ${pathOf(req.originalUrl)} ${status} (${ms}ms)`;
  },

  customErrorMessage: (req, res) => {
    return `${req.method} ${pathOf(req.originalUrl)} ${res.statusCode} failed`;
  },
});

/** Request id (X-Request-Id), no-store caching and request logging. */
export const requestLogger = (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  httpLogger(req, res);

  return next();
};
