import prisma from "./configs/prisma-client.js";
import { createRedisConnection } from "./configs/redis.js";
import { logError, logInfo } from "./utils/log.util.js";

// Background worker process (separate from the API). Register BullMQ workers here, one per
// queue in configs/enums.js `queueNames`, e.g.:
//   workers.push(new Worker(queueNames.crawlNovel, crawlNovelProcessor, { connection: createRedisConnection(), concurrency: 2 }));
const workers = [];

const connection = createRedisConnection();

const start = async () => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    await connection.ping();
    logInfo(`[Worker] Ready (${workers.length} queue worker(s) registered)`);
  } catch (error) {
    logError(error);
    logInfo("[Worker] Startup failed (check DATABASE_URL and REDIS_URL)");
    process.exit(1);
  }
};

let isShuttingDown = false;

// Let running jobs finish, then close connections
const shutdown = async (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  logInfo(`[Worker] Shutting down (${signal})...`);

  try {
    await Promise.all(workers.map((worker) => worker.close()));
    connection.disconnect();
    await prisma.$disconnect();
    logInfo("[Worker] Shutdown complete");
    process.exit(0);
  } catch (error) {
    logError(error);
    process.exit(1);
  }
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

start();
