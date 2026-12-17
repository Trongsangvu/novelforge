import express from "express";

import glossaryController from "../controllers/glossary.controller.js";
import { translatorPlusTokenRequired } from "../middlewares/auth.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  createTermRequest,
  listTermsRequest,
  termIdRequest,
  updateTermRequest,
} from "../requests/glossary.request.js";

const router = express.Router();

router.get(
  "/",
  translatorPlusTokenRequired,
  validateRequest(listTermsRequest),
  glossaryController.list,
);

router.post(
  "/",
  translatorPlusTokenRequired,
  validateRequest(createTermRequest),
  glossaryController.create,
);

router.patch(
  "/:termId",
  translatorPlusTokenRequired,
  validateRequest(updateTermRequest),
  glossaryController.update,
);

router.delete(
  "/:termId",
  translatorPlusTokenRequired,
  validateRequest(termIdRequest),
  glossaryController.remove,
);

export default router;
