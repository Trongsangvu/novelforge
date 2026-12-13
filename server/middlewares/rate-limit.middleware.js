import { createHash } from "crypto";

import { getApiRedis } from "../configs/redis.js";
import { Http } from "../configs/response.js";
import { logger } from "../utils/log.util.js";

const hashValue = (value) => {
  return createHash("sha256").update(value).digest("hex").slice(0, 32);
};

const buildRateLimitKey = (name, type, value) => {
  return `rl:${name}:${type}:${hashValue(value)}`;
};

// Fixed window: INCR, and set the expiry on the first hit.
const hit = async (key, windowSec) => {
  const redis = getApiRedis();
  const count = await redis.incr(key);

  if (count === 1) {
    await redis.expire(key, windowSec);
  }

  const ttl = count === 1 ? windowSec : await redis.ttl(key);

  return {
    count,
    retryAfter: ttl > 0 ? ttl : windowSec,
  };
};

const buildChecks = (name, req, { perIp, perEmail }) => {
  const checks = [
    {
      key: buildRateLimitKey(name, "ip", req.ip ?? ""),
      limit: perIp,
    },
  ];

  const email = req.body?.email;

  if (perEmail && typeof email === "string") {
    checks.push({
      key: buildRateLimitKey(name, "email", email.trim().toLowerCase()),
      limit: perEmail,
    });
  }

  return checks;
};

/**
 * Redis-backed rate limit per client IP and per body `email` when `perEmail` is set.
 * If Redis is unreachable, the request is allowed and the failure is logged.
 * @param {string} name - Bucket name, e.g. "auth.login".
 */
export const rateLimit = (name, { perIp, perEmail, windowSec = 60 }) => {
  return async (req, res, next) => {
    const checks = buildChecks(name, req, { perIp, perEmail });

    try {
      for (const { key, limit } of checks) {
        const { count, retryAfter } = await hit(key, windowSec);

        if (count > limit) {
          res.setHeader("Retry-After", String(retryAfter));
          return Http.error(res, "RATE_LIMITED");
        }
      }
    } catch (err) {
      logger.error({ err }, "[RateLimit] Redis unavailable, request allowed");
    }

    return next();
  };
};
