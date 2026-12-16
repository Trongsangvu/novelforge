import express from "express";

import userController from "../controllers/user.controller.js";
import { adminTokenRequired } from "../middlewares/auth.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  listUsersRequest,
  updateUserRequest,
} from "../requests/user.request.js";

const router = express.Router();

router.get(
  "/",
  adminTokenRequired,
  validateRequest(listUsersRequest),
  userController.list,
);

router.patch(
  "/:id",
  adminTokenRequired,
  validateRequest(updateUserRequest),
  userController.update,
);

export default router;
