import { roles as accountRoles } from "../configs/enums.js";
import { Http } from "../configs/response.js";
import authService from "../services/auth.service.js";
import { verifyAccessToken } from "../utils/jwt.util.js";

/**
 * Requires `Authorization: Bearer <access token>`. The user is loaded from the database on
 * every request, so a role change or lock takes effect immediately.
 * @param {...string} roles - Allowed roles. Empty = any logged-in user.
 *   No hierarchy: list ADMIN explicitly if admins may call the route.
 */
export const tokenRequired =
  (...roles) =>
  async (req, res, next) => {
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

    if (roles.length && !roles.includes(user.role)) {
      return Http.error(res, "FORBIDDEN");
    }

    req.user = user;

    return next();
  };

export const adminTokenRequired = tokenRequired(accountRoles.admin);
export const editorTokenRequired = tokenRequired(accountRoles.editor);
export const translatorTokenRequired = tokenRequired(accountRoles.translator);
export const editorPlusTokenRequired = tokenRequired(
  accountRoles.editor,
  accountRoles.admin,
);
export const translatorPlusTokenRequired = tokenRequired(
  accountRoles.translator,
  accountRoles.editor,
  accountRoles.admin,
);
export const allTokenRequired = tokenRequired();
