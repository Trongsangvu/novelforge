import express from "express";

import publicController from "../controllers/public.controller.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  noInputRequest,
  updatesRequest,
} from "../requests/public.request.js";

const router = express.Router();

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
