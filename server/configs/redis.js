import { Redis } from "ioredis";

import { config } from "./constants.js";

/**
 * BullMQ requires `maxRetriesPerRequest: null` on connections used by Workers.
 * Create one connection per Queue/Worker/QueueEvents; do not share them.
 */
export const createRedisConnection = () =>
  new Redis(config.redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
  });

let apiClient;

/**
 * Shared client for the API process (rate limiting). Fails fast instead of queueing
 * commands while Redis is down, so a Redis outage never hangs requests.
 */
export const getApiRedis = () => {
  apiClient ??= new Redis(config.redisUrl, {
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
  });
  apiClient.on("error", () => {}); // reported by the rate limiter when a command fails
  return apiClient;
};

export const closeApiRedis = () => apiClient?.disconnect();
