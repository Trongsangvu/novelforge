import { createServer } from "http";

import app from "./app.js";
import { config } from "./configs/constants.js";
import adminController from "./controllers/admin.controller.js";
import prisma from "./configs/prisma-client.js";
import { closeApiRedis } from "./configs/redis.js";
import { logError, logInfo } from "./utils/log.util.js";
import { closeMailer } from "./utils/mail.util.js";

const server = createServer(app);

// Database connection (fail fast if PostgreSQL is unreachable)
const connectDatabase = async () => {
  const start = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    logInfo(`[Database] Connected (${Date.now() - start}ms)`);
  } catch (error) {
    logError(error);
    logInfo("[Database] Connection failed");
    process.exit(1);
  }
};

const handleServerError = (error) => {
  if (error.syscall !== "listen") throw error;

  const messages = {
    EACCES: `Port ${config.port} requires elevated privileges`,
    EADDRINUSE: `Port ${config.port} is already in use`,
  };
  logInfo(`[Server] Error: ${messages[error.code] || error.message}`);
  process.exit(1);
};

const startServer = async () => {
  await connectDatabase();
  await adminController.initAdmin();

  server
    .listen(config.port)
    .on("error", handleServerError)
    .on("listening", () =>
      logInfo(`[Server] Listening on port ${config.port} (${config.env})`),
    );
};

let isShuttingDown = false;

// Graceful shutdown: stop accepting requests, then close the database
const shutdown = async (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  logInfo(`[Server] Shutting down (${signal})...`);

  try {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    closeMailer();
    closeApiRedis();
    await prisma.$disconnect();
    logInfo("[Server] Shutdown complete");
    process.exit(0);
  } catch (error) {
    logError(error);
    process.exit(1);
  }
};

process.on("SIGTERM", () => shutdown("SIGTERM")); // PM2 / Docker
process.on("SIGINT", () => shutdown("SIGINT")); // Ctrl+C

startServer();
