import express from "express";

import chapterController from "../controllers/chapter.controller.js";
import {
  editorPlusTokenRequired,
  translatorPlusTokenRequired,
} from "../middlewares/auth.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  chapterIdRequest,
  reviewChapterRequest,
  updateChapterRequest,
} from "../requests/chapter.request.js";

const router = express.Router();

router.get(
  "/:id",
  translatorPlusTokenRequired,
  validateRequest(chapterIdRequest),
  chapterController.get,
);

router.patch(
  "/:id",
  translatorPlusTokenRequired,
  validateRequest(updateChapterRequest),
  chapterController.update,
);

router.post(
  "/:id/submit",
  translatorPlusTokenRequired,
  validateRequest(chapterIdRequest),
  chapterController.submit,
);

router.post(
  "/:id/review",
  editorPlusTokenRequired,
  validateRequest(reviewChapterRequest),
  chapterController.review,
);

export default router;
