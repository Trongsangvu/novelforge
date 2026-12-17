export const endpoints = {
  auth: {
    login: "/auth/login",
    google: "/auth/google",
    refresh: "/auth/refresh",
    logout: "/auth/logout",
    me: "/auth/me",
  },
} as const;
