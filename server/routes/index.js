import express from "express";

import authRoutes from "./auth.routes.js";

const router = express.Router();

// Mount feature routers here, one per module (see docs/API.md).
router.use("/auth", authRoutes);

export default router;
