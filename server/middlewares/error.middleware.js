import multer from "multer";

import { Http } from "../configs/response.js";
import { AppError } from "../utils/app-error.js";

export const notFoundHandler = (_req, res) => Http.error(res, "NOT_FOUND");

export const errorHandler = (err, _req, res, _next) => {
  if (res.headersSent) return;
  if (err instanceof AppError) return Http.error(res, err.code, err.details);
  if (err instanceof multer.MulterError) {
    return err.code === "LIMIT_FILE_SIZE"
      ? Http.error(res, "PAYLOAD_TOO_LARGE")
      : Http.error(res, "VALIDATION_ERROR", [{ message: err.message }]);
  }
  if (err.type === "entity.too.large")
    return Http.error(res, "PAYLOAD_TOO_LARGE");
  if (err.type === "entity.parse.failed")
    return Http.error(res, "VALIDATION_ERROR");
  return Http.serverError(res, err);
};
