import jwt from "jsonwebtoken";

import { config } from "../configs/constants.js";

const options = { issuer: "novelforge", audience: "novelforge-web" };

export const signAccessToken = (userId) =>
  jwt.sign({ typ: "access" }, config.auth.accessSecret, {
    ...options,
    algorithm: "HS256",
    subject: userId,
    expiresIn: config.auth.accessTtl,
  });

export const verifyAccessToken = (token) => {
  try {
    const payload = jwt.verify(token, config.auth.accessSecret, {
      ...options,
      algorithms: ["HS256"],
    });
    return payload.typ === "access" && typeof payload.sub === "string"
      ? payload.sub
      : null;
  } catch {
    return null;
  }
};
