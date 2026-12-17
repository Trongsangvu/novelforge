import express from "express";

import authRoutes from "./auth.routes.js";
import chapterRoutes from "./chapter.routes.js";
import glossaryRoutes from "./glossary.routes.js";
import novelRoutes from "./novel.routes.js";
import publicRoutes from "./public.routes.js";
import readerRoutes from "./reader.routes.js";
import userRoutes from "./user.routes.js";

const router = express.Router();

router.use("/auth", authRoutes);
router.use("/novels", novelRoutes);
router.use("/chapters", chapterRoutes);
router.use("/glossary", glossaryRoutes);
router.use("/admin/users", userRoutes);
router.use("/me", readerRoutes);
router.use("/public", publicRoutes);

export default router;
