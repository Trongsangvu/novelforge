export const routes = {
  home: "/",
  library: "/library",
  admin: "/admin",
  terms: "/terms",
  privacy: "/privacy",
  auth: {
    login: "/login",
    register: "/register",
    forgotPassword: "/forgot-password"
  }
};

/** Need a session. */
export const protectedRoutes = [routes.library, routes.admin];

/** Signed-in users are sent home. */
export const guestOnlyRoutes = [routes.auth.login, routes.auth.register, routes.auth.forgotPassword];

/** Roles allowed in the admin area (matches tokenRequired(...roles) on the backend). */
export const adminRoles = ["ADMIN", "EDITOR", "TRANSLATOR"];
