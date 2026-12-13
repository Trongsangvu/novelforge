import { config } from "../configs/constants.js";
import { Http } from "../configs/response.js";

export const checkOrigin = (req, res, next) => {
  const origin = req.headers.origin;
  if (origin !== undefined && origin !== config.webOrigin)
    return Http.error(res, "ORIGIN_NOT_ALLOWED");
  next();
};

export const originRequired = (req, res, next) => {
  if (req.headers.origin !== config.webOrigin)
    return Http.error(res, "ORIGIN_NOT_ALLOWED");
  next();
};
