import prisma from "../configs/prisma-client.js";
import { hashPassword } from "../utils/password.util.js";

const users = prisma.user;

/**
 * Creates an ADMIN account if `email` is not registered yet; never changes an existing account.
 * @returns {Promise<{ status: "created" | "exists" | "conflict" }>}
 *   exists = already an admin, conflict = registered with another role (left untouched).
 */
const createAdmin = async ({ email, password, displayName = "Admin" }) => {
  const existing = await users.findUnique({ where: { email }, select: { role: true } });
  if (existing) return { status: existing.role === "ADMIN" ? "exists" : "conflict" };

  const passwordHash = await hashPassword(password);

  try {
    await users.create({ data: { email, passwordHash, displayName, role: "ADMIN" } });
    return { status: "created" };
  } catch (err) {
    // Another process created the same email first
    if (err.code === "P2002") return { status: "exists" };
    throw err;
  }
};

export default { createAdmin };
