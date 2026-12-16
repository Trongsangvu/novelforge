import "../helpers/env.js";

import assert from "node:assert/strict";
import { afterEach, before, describe, test } from "node:test";

import { replace, restoreAll } from "../helpers/stub.js";

let userService;
let prisma;

before(async () => {
  prisma = (await import("../../configs/prisma-client.js")).default;
  userService = (await import("../../services/user.service.js")).default;
});

afterEach(restoreAll);

const admin = { id: "a1", role: "ADMIN" };
const row = (id) => ({ id, email: `${id}@example.com`, role: "READER" });

describe("F-AU-08 list users", () => {
  test("filters by role and searches email or display name", async () => {
    const findMany = replace(prisma.user, "findMany", async () => []);
    await userService.list({ role: "EDITOR", q: "an", limit: 10 });
    const { where } = findMany.mock.calls[0].arguments[0];
    assert.equal(where.role, "EDITOR");
    assert.equal(where.OR.length, 2);
    assert.equal(where.OR[0].email.mode, "insensitive");
    assert.equal(where.OR[1].displayName.contains, "an");
  });

  test("never selects the password hash", async () => {
    const findMany = replace(prisma.user, "findMany", async () => []);
    await userService.list({ limit: 10 });
    const { select } = findMany.mock.calls[0].arguments[0];
    assert.equal(select.passwordHash, undefined);
    assert.equal(select.email, true);
  });

  test("nextCursor is the last item of the page when more rows exist", async () => {
    replace(prisma.user, "findMany", async () => [
      row("u1"),
      row("u2"),
      row("u3"),
    ]);
    const res = await userService.list({ limit: 2 });
    assert.equal(res.items.length, 2);
    assert.deepEqual(res.meta, { nextCursor: "u2", limit: 2 });
  });

  test("nextCursor is null on the last page and the cursor is passed on", async () => {
    const findMany = replace(prisma.user, "findMany", async () => [row("u1")]);
    const res = await userService.list({ limit: 2, cursor: "u0" });
    assert.equal(res.meta.nextCursor, null);
    const args = findMany.mock.calls[0].arguments[0];
    assert.deepEqual(args.cursor, { id: "u0" });
    assert.equal(args.skip, 1);
  });
});

describe("F-AU-06 change role / lock account", () => {
  const stub = ({ found = true } = {}) => ({
    find: replace(prisma.user, "findUnique", async () =>
      found ? { id: "u1" } : null,
    ),
    update: replace(prisma.user, "update", async ({ data }) => ({
      id: "u1",
      ...data,
    })),
    revoke: replace(prisma.refreshToken, "updateMany", async () => ({
      count: 2,
    })),
  });

  test("changes the role and keeps sessions", async () => {
    const db = stub();
    const res = await userService.update(admin, "u1", { role: "TRANSLATOR" });
    assert.deepEqual(db.update.mock.calls[0].arguments[0].data, {
      role: "TRANSLATOR",
    });
    assert.equal(res.role, "TRANSLATOR");
    assert.equal(db.revoke.mock.callCount(), 0);
  });

  test("locking revokes every active refresh token of the account", async () => {
    const db = stub();
    await userService.update(admin, "u1", { status: "LOCKED" });
    const args = db.revoke.mock.calls[0].arguments[0];
    assert.deepEqual(args.where, { userId: "u1", revokedAt: null });
    assert.ok(args.data.revokedAt instanceof Date);
  });

  test("unlocking does not touch tokens", async () => {
    const db = stub();
    await userService.update(admin, "u1", { status: "ACTIVE" });
    assert.equal(db.revoke.mock.callCount(), 0);
  });

  test("an admin cannot change their own role or lock themselves", async () => {
    const db = stub();
    for (const input of [{ role: "READER" }, { status: "LOCKED" }]) {
      await assert.rejects(userService.update(admin, "a1", input), {
        code: "FORBIDDEN",
      });
    }
    assert.equal(db.update.mock.callCount(), 0);
    assert.equal(db.revoke.mock.callCount(), 0);
  });

  test("an unknown account is NOT_FOUND", async () => {
    const db = stub({ found: false });
    await assert.rejects(userService.update(admin, "zzz", { role: "READER" }), {
      code: "NOT_FOUND",
    });
    assert.equal(db.update.mock.callCount(), 0);
  });
});
