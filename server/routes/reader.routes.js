import express from "express";

import readerController from "../controllers/reader.controller.js";
import { allTokenRequired } from "../middlewares/auth.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  novelIdRequest,
  pageRequest,
  saveProgressRequest,
} from "../requests/reader.request.js";

const router = express.Router();

// Any logged-in account (Reader and above); data is always the caller's own.
router.get(
  "/bookmarks",
  allTokenRequired,
  validateRequest(pageRequest),
  readerController.listBookmarks,
);

router.put(
  "/bookmarks/:novelId",
  allTokenRequired,
  validateRequest(novelIdRequest),
  readerController.addBookmark,
);

router.delete(
  "/bookmarks/:novelId",
  allTokenRequired,
  validateRequest(novelIdRequest),
  readerController.removeBookmark,
);

router.get(
  "/history",
  allTokenRequired,
  validateRequest(pageRequest),
  readerController.listHistory,
);

router.put(
  "/progress",
  allTokenRequired,
  validateRequest(saveProgressRequest),
  readerController.saveProgress,
);

export default router;
