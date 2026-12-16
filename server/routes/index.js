import express from "express";

import authRoutes from "./auth.routes.js";
import chapterRoutes from "./chapter.routes.js";
import novelRoutes from "./novel.routes.js";
import publicRoutes from "./public.routes.js";
import readerRoutes from "./reader.routes.js";
import userRoutes from "./user.routes.js";

const router = express.Router();

router.use("/auth", authRoutes);
router.use("/admin/novels", novelRoutes);
router.use("/admin", chapterRoutes);
router.use("/admin/users", userRoutes);
router.use("/me", readerRoutes);
router.use("", publicRoutes);

export default router;
