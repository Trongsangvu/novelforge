import express from "express";

import publicController from "../controllers/public.controller.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  listNovelsRequest,
  listPublicChaptersRequest,
  noInputRequest,
  novelSlugRequest,
  publicChapterRequest,
  rankingsRequest,
  updatesRequest,
} from "../requests/public.request.js";

const router = express.Router();

// No authentication: everything here is readable by anyone.
router.get(
  "/novels",
  validateRequest(listNovelsRequest),
  publicController.listNovels,
);

// Fixed paths must be declared before "/novels/:slug".
router.get(
  "/novels/featured",
  validateRequest(noInputRequest),
  publicController.featured,
);

router.get(
  "/novels/rankings",
  validateRequest(rankingsRequest),
  publicController.rankings,
);

router.get(
  "/novels/:slug",
  validateRequest(novelSlugRequest),
  publicController.getNovel,
);

router.get(
  "/novels/:slug/chapters",
  validateRequest(listPublicChaptersRequest),
  publicController.listChapters,
);

router.get(
  "/novels/:slug/chapters/:number",
  validateRequest(publicChapterRequest),
  publicController.getChapter,
);

router.get(
  "/genres",
  validateRequest(noInputRequest),
  publicController.listGenres,
);

router.get(
  "/updates",
  validateRequest(updatesRequest),
  publicController.updates,
);

export default router;
