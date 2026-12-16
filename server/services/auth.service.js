import { config } from "../configs/constants.js";
import prisma from "../configs/prisma-client.js";
import { AppError } from "../utils/app-error.js";
import { logger } from "../utils/log.util.js";
import { verifyGoogleIdToken } from "../utils/google.util.js";
import { signAccessToken } from "../utils/jwt.util.js";
import {
  hashPassword,
  verifyDummyPassword,
  verifyPassword,
} from "../utils/password.util.js";
import {
  addMs,
  durationToMs,
  generateToken,
  hashToken,
} from "../utils/token.util.js";

const users = prisma.user;
const refreshTokens = prisma.refreshToken;
const passwordResets = prisma.passwordResetToken;

const RESET_TTL_MS = 30 * 60 * 1000; // SPEC F-AU-05
const REFRESH_TTL_MS = durationToMs(config.auth.refreshTtl);

const publicUser = ({ id, email, displayName, role }) => {
  return { id, email, displayName, role };
};

const startSession = async (user, tx = prisma) => {
  const refreshToken = generateToken();

  await tx.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: addMs(new Date(), REFRESH_TTL_MS),
    },
  });

  return {
    accessToken: signAccessToken(user.id),
    refreshToken,
    user: publicUser(user),
  };
};

const register = async ({ email, password, displayName }) => {
  const passwordHash = await hashPassword(password);

  try {
    const user = await users.create({
      data: { email, passwordHash, displayName },
    });

    logger.info({ userId: user.id }, "[Auth] Registered");
    return await startSession(user);
  } catch (err) {
    if (err.code === "P2002") {
      throw new AppError("CONFLICT", [
        { path: "email", message: "Email đã được đăng ký" },
      ]);
    }

    throw err;
  }
};

const login = async ({ email, password }) => {
  const user = await users.findUnique({
    where: { email },
  });

  if (!user) {
    await verifyDummyPassword(password);
    logger.warn("[Auth] Login failed: unknown email");
    throw new AppError("INVALID_CREDENTIALS");
  }

  // Google-only accounts have no password: same response as a wrong password.
  const isValidPassword =
    user.passwordHash !== null &&
    (await verifyPassword(user.passwordHash, password));

  if (!isValidPassword) {
    logger.warn({ userId: user.id }, "[Auth] Login failed: wrong password");
    throw new AppError("INVALID_CREDENTIALS");
  }

  if (user.status !== "ACTIVE") {
    logger.warn({ userId: user.id }, "[Auth] Login blocked: account locked");
    throw new AppError("ACCOUNT_LOCKED");
  }

  logger.info({ userId: user.id }, "[Auth] Login");
  return startSession(user);
};

const loginWithGoogle = async (idToken, verify = verifyGoogleIdToken) => {
  const profile = await verify(idToken);

  if (!profile.emailVerified || !profile.email) {
    logger.warn("[Auth] Google login rejected: email not verified");
    throw new AppError("GOOGLE_TOKEN_INVALID");
  }

  const email = profile.email.toLowerCase();

  let user = await users.findUnique({
    where: { googleId: profile.sub },
  });

  if (!user) {
    const existingUser = await users.findUnique({ where: { email } });

    if (existingUser) {
      // Google verified this email, so the existing account can be linked safely.
      user = await users.update({
        where: { id: existingUser.id },
        data: { googleId: profile.sub },
      });

      logger.info({ userId: user.id }, "[Auth] Google account linked");
    } else {
      const displayName = (profile.name || email.split("@")[0])
        .trim()
        .slice(0, 60);

      user = await users.create({
        data: {
          email,
          googleId: profile.sub,
          displayName,
        },
      });

      logger.info({ userId: user.id }, "[Auth] Registered via Google");
    }
  }

  if (user.status !== "ACTIVE") {
    logger.warn(
      { userId: user.id },
      "[Auth] Google login blocked: account locked",
    );

    throw new AppError("ACCOUNT_LOCKED");
  }

  logger.info({ userId: user.id }, "[Auth] Google login");

  return startSession(user);
};

const refresh = async (refreshToken) => {
  if (!refreshToken) {
    throw new AppError("UNAUTHENTICATED");
  }

  const stored = await refreshTokens.findUnique({
    where: { tokenHash: hashToken(refreshToken) },
    include: { user: true },
  });

  if (!stored) {
    throw new AppError("UNAUTHENTICATED");
  }

  if (stored.revokedAt) {
    await refreshTokens.updateMany({
      where: { userId: stored.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    logger.warn(
      { userId: stored.userId },
      "[Auth] Refresh token reuse detected: all sessions revoked",
    );

    throw new AppError("UNAUTHENTICATED");
  }

  if (stored.expiresAt <= new Date() || stored.user.status !== "ACTIVE") {
    throw new AppError("UNAUTHENTICATED");
  }

  return prisma.$transaction(async (tx) => {
    const { count } = await tx.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    if (count !== 1) {
      throw new AppError("UNAUTHENTICATED");
    }

    return startSession(stored.user, tx);
  });
};

const logout = async (refreshToken) => {
  if (!refreshToken) {
    return;
  }

  await refreshTokens.updateMany({
    where: { tokenHash: hashToken(refreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
};

const findActiveUser = async (userId) => {
  const user = await users.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      displayName: true,
      role: true,
      status: true,
    },
  });

  if (user?.status !== "ACTIVE") {
    return null;
  }

  return user;
};

const createPasswordReset = async (email) => {
  const user = await users.findUnique({
    where: { email },
  });

  if (!user || user.status !== "ACTIVE") {
    return null;
  }

  const token = generateToken();

  await passwordResets.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: addMs(new Date(), RESET_TTL_MS),
    },
  });

  logger.info({ userId: user.id }, "[Auth] Password reset requested");
  return { token, user };
};

const resetPassword = async ({ token, password }) => {
  const stored = await passwordResets.findUnique({
    where: { tokenHash: hashToken(token) },
  });

  if (!stored || stored.usedAt || stored.expiresAt <= new Date()) {
    throw new AppError("TOKEN_INVALID");
  }

  const passwordHash = await hashPassword(password);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const { count } = await tx.passwordResetToken.updateMany({
      where: { id: stored.id, usedAt: null },
      data: { usedAt: now },
    });

    if (count !== 1) {
      throw new AppError("TOKEN_INVALID");
    }

    await tx.user.update({
      where: { id: stored.userId },
      data: { passwordHash },
    });

    await tx.refreshToken.updateMany({
      where: { userId: stored.userId, revokedAt: null },
      data: { revokedAt: now },
    });
  });

  logger.info(
    { userId: stored.userId },
    "[Auth] Password reset completed: all sessions revoked",
  );
};

export default {
  register,
  login,
  loginWithGoogle,
  refresh,
  logout,
  findActiveUser,
  createPasswordReset,
  resetPassword,
};
