import express from "express";

import novelController from "../controllers/novel.controller.js";
import {
  editorPlusTokenRequired,
  translatorPlusTokenRequired,
} from "../middlewares/auth.middleware.js";
import { uploadCover } from "../middlewares/upload.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  createNovelRequest,
  listNovelsRequest,
  novelIdRequest,
  setAssigneesRequest,
  updateNovelRequest,
} from "../requests/novel.request.js";

const router = express.Router();

router.get(
  "/",
  translatorPlusTokenRequired,
  validateRequest(listNovelsRequest),
  novelController.list,
);

router.post(
  "/",
  editorPlusTokenRequired,
  validateRequest(createNovelRequest),
  novelController.create,
);

// Translator
router.get(
  "/:id",
  translatorPlusTokenRequired,
  validateRequest(novelIdRequest),
  novelController.get,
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
