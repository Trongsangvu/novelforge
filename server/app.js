import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";

import { config } from "./configs/constants.js";
import prisma from "./configs/prisma-client.js";
import { Http } from "./configs/response.js";
import { errorHandler, notFoundHandler } from "./middlewares/error.middleware.js";
import { checkOrigin } from "./middlewares/origin.middleware.js";
import { requestLogger } from "./middlewares/request-logger.middleware.js";
import routes from "./routes/index.js";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", config.trustProxyHops); // 1 = behind one nginx / Cloudflare hop

// Request id + logging
app.use(requestLogger);

// Security middleware
app.use(helmet());
app.use(
  cors({
    origin: [config.webOrigin],
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
    exposedHeaders: ["X-Request-Id", "Retry-After"],
    credentials: true,
  }),
);
app.use(checkOrigin);

// Body + cookie parsing
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// Health check endpoints
app.get("/api/v1/health", (_req, res) => Http.ok(res, { status: "ok" }));
app.get("/api/v1/health/ready", async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  return Http.ok(res, { status: "ok", database: "up" });
});

// API routes
app.use("/api/v1", routes);

// 404 + error handlers
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
