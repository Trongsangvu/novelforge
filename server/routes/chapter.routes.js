import express from "express";

import chapterController from "../controllers/chapter.controller.js";
import {
  editorPlusTokenRequired,
  translatorPlusTokenRequired,
} from "../middlewares/auth.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  chapterIdRequest,
  listChaptersRequest,
  reviewChapterRequest,
  updateChapterRequest,
} from "../requests/chapter.request.js";

const router = express.Router();

// Translator: only for novels they are assigned to (checked in the service).
router.get(
  "/novels/:id/chapters",
  translatorPlusTokenRequired,
  validateRequest(listChaptersRequest),
  chapterController.list,
);

router.get(
  "/chapters/:id",
  translatorPlusTokenRequired,
  validateRequest(chapterIdRequest),
  chapterController.get,
);

router.patch(
  "/chapters/:id",
  translatorPlusTokenRequired,
  validateRequest(updateChapterRequest),
  chapterController.update,
);

router.post(
  "/chapters/:id/submit",
  translatorPlusTokenRequired,
  validateRequest(chapterIdRequest),
  chapterController.submit,
);

router.post(
  "/chapters/:id/review",
  editorPlusTokenRequired,
  validateRequest(reviewChapterRequest),
  chapterController.review,
);

export default router;
