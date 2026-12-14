import express from "express";

import authController from "../controllers/auth.controller.js";
import { allTokenRequired } from "../middlewares/auth.middleware.js";
import { originRequired } from "../middlewares/origin.middleware.js";
import { rateLimit } from "../middlewares/rate-limit.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  forgotPasswordRequest,
  googleLoginRequest,
  loginRequest,
  registerRequest,
  resetPasswordRequest,
} from "../requests/auth.request.js";

const router = express.Router();

router.post(
  "/register",
  rateLimit("auth.register", { perIp: 10 }),
  validateRequest(registerRequest),
  authController.register,
);

router.post(
  "/login",
  rateLimit("auth.login", { perIp: 20, perEmail: 5 }),
  validateRequest(loginRequest),
  authController.login,
);

router.post(
  "/google",
  rateLimit("auth.google", { perIp: 20 }),
  validateRequest(googleLoginRequest),
  authController.googleLogin,
);

router.post(
  "/refresh",
  originRequired,
  rateLimit("auth.refresh", { perIp: 60 }),
  authController.refresh,
);

router.post(
  "/logout",
  originRequired,
  rateLimit("auth.logout", { perIp: 60 }),
  authController.logout,
);

router.post(
  "/forgot-password",
  rateLimit("auth.forgot", { perIp: 10, perEmail: 3 }),
  validateRequest(forgotPasswordRequest),
  authController.forgotPassword,
);

router.post(
  "/reset-password",
  rateLimit("auth.reset", { perIp: 10 }),
  validateRequest(resetPasswordRequest),
  authController.resetPassword,
);

router.get(
  "/me",
  allTokenRequired,
  authController.me,
);

export default router;
