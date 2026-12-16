import express from "express";

import authRoutes from "./auth.routes.js";
import chapterRoutes from "./chapter.routes.js";
import novelRoutes from "./novel.routes.js";

const router = express.Router();

router.use("/auth", authRoutes);
router.use("/admin/novels", novelRoutes);
router.use("/admin", chapterRoutes);

export default router;
