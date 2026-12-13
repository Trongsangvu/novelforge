import { Http } from "../configs/response.js";
import authService from "../services/auth.service.js";
import { verifyAccessToken } from "../utils/jwt.util.js";

/**
 * Requires `Authorization: Bearer <access token>`. The user is loaded from the database on
 * every request, so a role change or lock takes effect immediately.
 */
export const authenticate = async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization ?? "").split(" ");

  if (scheme?.toLowerCase() !== "bearer" || !token) {
    return Http.error(res, "UNAUTHENTICATED");
  }

  const userId = verifyAccessToken(token);

  if (!userId) {
    return Http.error(res, "UNAUTHENTICATED");
  }

  const user = await authService.findActiveUser(userId);

  if (!user) {
    return Http.error(res, "UNAUTHENTICATED");
  }

  req.user = user;

  return next();
};

/**
 * Use after `authenticate`. No role hierarchy: list every allowed role explicitly,
 * e.g. authorize(roles.editor, roles.admin). With no arguments any logged-in user passes.
 */
export const authorize = (...allowed) => {
  return (req, res, next) => {
    if (allowed.length && !allowed.includes(req.user.role)) {
      return Http.error(res, "FORBIDDEN");
    }

    return next();
  };
};
