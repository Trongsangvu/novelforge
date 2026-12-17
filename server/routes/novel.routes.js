import express from "express";

import chapterController from "../controllers/chapter.controller.js";
import novelController from "../controllers/novel.controller.js";
import publicController from "../controllers/public.controller.js";
import {
  editorPlusTokenRequired,
  translatorPlusTokenRequired,
} from "../middlewares/auth.middleware.js";
import { uploadCover } from "../middlewares/upload.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import { listChaptersRequest } from "../requests/chapter.request.js";
import {
  createNovelRequest,
  listNovelsRequest as listManagedNovelsRequest,
  novelIdRequest,
  setAssigneesRequest,
  updateNovelRequest,
} from "../requests/novel.request.js";
import {
  listNovelsRequest,
  listPublicChaptersRequest,
  noInputRequest,
  novelSlugRequest,
  publicChapterRequest,
  rankingsRequest,
} from "../requests/public.request.js";

const router = express.Router();

router.get(
  "/",
  validateRequest(listNovelsRequest),
  publicController.listNovels,
);

router.get(
  "/featured",
  validateRequest(noInputRequest),
  publicController.featured,
);

router.get(
  "/rankings",
  validateRequest(rankingsRequest),
  publicController.rankings,
);

router.get(
  "/manage",
  translatorPlusTokenRequired,
  validateRequest(listManagedNovelsRequest),
  novelController.list,
);

router.get(
  "/manage/:id",
  translatorPlusTokenRequired,
  validateRequest(novelIdRequest),
  novelController.get,
);

router.get(
  "/manage/:id/chapters",
  translatorPlusTokenRequired,
  validateRequest(listChaptersRequest),
  chapterController.list,
);

router.get(
  "/:slug",
  validateRequest(novelSlugRequest),
  publicController.getNovel,
);

router.get(
  "/:slug/chapters",
  validateRequest(listPublicChaptersRequest),
  publicController.listChapters,
);

router.get(
  "/:slug/chapters/:number",
  validateRequest(publicChapterRequest),
  publicController.getChapter,
);

router.post(
  "/",
  editorPlusTokenRequired,
  validateRequest(createNovelRequest),
  novelController.create,
);

router.patch(
  "/:id",
  editorPlusTokenRequired,
  validateRequest(updateNovelRequest),
  novelController.update,
);

router.delete(
  "/:id",
  editorPlusTokenRequired,
  validateRequest(novelIdRequest),
  novelController.remove,
);

router.post(
  "/:id/cover",
  editorPlusTokenRequired,
  uploadCover,
  validateRequest(novelIdRequest),
  novelController.setCover,
);

router.put(
  "/:id/assignees",
  editorPlusTokenRequired,
  validateRequest(setAssigneesRequest),
  novelController.setAssignees,
);

export default router;
