import prisma from "../configs/prisma-client.js";
import { AppError } from "../utils/app-error.js";
import { hashPassword } from "../utils/password.util.js";

// Model delegates, named once so queries below read shorter.
const users = prisma.user;
const refreshTokens = prisma.refreshToken;

const createAdmin = async ({ email, password, displayName = "Admin" }) => {
  const existing = await users.findUnique({
    where: { email },
    select: { role: true },
  });

  if (existing) {
    return { status: existing.role === "ADMIN" ? "exists" : "conflict" };
  }

  const passwordHash = await hashPassword(password);

  try {
    await users.create({
      data: {
        email,
        passwordHash,
        displayName,
        role: "ADMIN",
      },
    });

    return { status: "created" };
  } catch (err) {
    // Another process created the same email first
    if (err.code === "P2002") return { status: "exists" };
    throw err;
  }
};

const userSelect = {
  id: true,
  email: true,
  displayName: true,
  role: true,
  status: true,
  createdAt: true,
  updatedAt: true,
};

// Lists accounts with optional role filter and email/name search, newest first (cursor pagination).
const list = async ({ role, q, limit, cursor }) => {
  const rows = await users.findMany({
    where: {
      ...(role && { role }),
      ...(q && {
        OR: [
          { email: { contains: q, mode: "insensitive" } },
          { displayName: { contains: q, mode: "insensitive" } },
        ],
      }),
    },
    select: userSelect,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursor && { cursor: { id: cursor }, skip: 1 }),
  });

  const items = rows.slice(0, limit);

  return {
    items,
    meta: {
      nextCursor: rows.length > limit ? items[items.length - 1].id : null,
      limit,
    },
  };
};

// Changes role and/or lock state. Locking also revokes every refresh token of the account.
const update = async (actor, id, { role, status }) => {
  if (id === actor.id) {
    // An admin must not demote or lock themselves out of the system.
    throw new AppError("FORBIDDEN");
  }

  const exists = await users.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!exists) throw new AppError("NOT_FOUND");

  const user = await users.update({
    where: { id },
    data: { ...(role && { role }), ...(status && { status }) },
    select: userSelect,
  });

  if (status === "LOCKED") {
    await refreshTokens.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  return user;
};

export default { createAdmin, list, update };
