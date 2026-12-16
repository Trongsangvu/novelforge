import "../helpers/env.js";

import assert from "node:assert/strict";
import { afterEach, before, describe, test } from "node:test";

import request from "supertest";

import { replace, restoreAll } from "../helpers/stub.js";

let app;
let prisma;
let tokens;

const users = {
  admin: { id: "a1", role: "ADMIN", status: "ACTIVE" },
  editor: { id: "e1", role: "EDITOR", status: "ACTIVE" },
  translator: { id: "t1", role: "TRANSLATOR", status: "ACTIVE" },
  reader: { id: "r1", role: "READER", status: "ACTIVE" },
  locked: { id: "l1", role: "ADMIN", status: "LOCKED" },
};

before(async () => {
  const { signAccessToken } = await import("../../utils/jwt.util.js");
  prisma = (await import("../../configs/prisma-client.js")).default;
  app = (await import("../../app.js")).default;
  tokens = Object.fromEntries(
    Object.entries(users).map(([name, u]) => [name, signAccessToken(u.id)]),
  );
});

afterEach(restoreAll);

const loginAs = (name) => {
  const user = users[name];
  replace(prisma.user, "findUnique", async ({ where }) =>
    where.id === user.id
      ? { ...user, email: "x@example.com", displayName: name }
      : { id: where.id },
  );
  return { Authorization: `Bearer ${tokens[name]}` };
};

const api = "/api/v1/admin/users";

describe("authentication and roles", () => {
  for (const [method, path] of [
    ["get", api],
    ["patch", `${api}/u1`],
  ]) {
    test(`${method.toUpperCase()} ${path} without a token is 401`, async () => {
      const res = await request(app)[method](path);
      assert.equal(res.status, 401);
    });

    for (const role of ["reader", "translator", "editor"]) {
      test(`${method.toUpperCase()} ${path} as ${role} is 403`, async () => {
        const call = request(app)[method](path);
        const res = await call.set(loginAs(role)).send({});
        assert.equal(res.status, 403);
        assert.equal(res.body.error.code, "FORBIDDEN");
      });
    }
  }

  test("F-AU-06 a locked account is rejected immediately, even with a valid token", async () => {
    const res = await request(app).get(api).set(loginAs("locked"));
    assert.equal(res.status, 401);
  });
});

describe("F-AU-08 GET /admin/users", () => {
  test("returns { data, meta } to an admin", async () => {
    const admin = loginAs("admin");
    const findMany = replace(prisma.user, "findMany", async () => [
      { id: "u1", email: "u1@example.com", role: "READER" },
    ]);
    const res = await request(app).get(`${api}?role=READER&q=u1`).set(admin);
    assert.equal(res.status, 200);
    assert.equal(res.body.data[0].id, "u1");
    assert.deepEqual(res.body.meta, { nextCursor: null, limit: 20 });
    assert.equal(findMany.mock.calls[0].arguments[0].where.role, "READER");
  });

  test("an unknown role or oversized limit is a validation error", async () => {
    const admin = loginAs("admin");
    for (const qs of ["role=GOD", "limit=1000"]) {
      const res = await request(app).get(`${api}?${qs}`).set(admin);
      assert.equal(res.status, 400);
      assert.equal(res.body.error.code, "VALIDATION_ERROR");
    }
  });
});

describe("F-AU-06 PATCH /admin/users/:id", () => {
  const stubWrite = () => {
    const update = replace(prisma.user, "update", async ({ data }) => ({
      id: "u1",
      ...data,
    }));
    const revoke = replace(prisma.refreshToken, "updateMany", async () => ({
      count: 1,
    }));
    return { update, revoke };
  };

  // loginAs also answers findUnique for other ids with a bare record, so the target exists.
  test("changes a role", async () => {
    const admin = loginAs("admin");
    const { update } = stubWrite();
    const res = await request(app)
      .patch(`${api}/u1`)
      .set(admin)
      .send({ role: "EDITOR" });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.role, "EDITOR");
    assert.equal(update.mock.callCount(), 1);
  });

  test("locking revokes the sessions of that account", async () => {
    const admin = loginAs("admin");
    const { revoke } = stubWrite();
    const res = await request(app)
      .patch(`${api}/u1`)
      .set(admin)
      .send({ status: "LOCKED" });
    assert.equal(res.status, 200);
    assert.equal(revoke.mock.calls[0].arguments[0].where.userId, "u1");
  });

  test("an admin cannot lock or demote themselves", async () => {
    const admin = loginAs("admin");
    const { update } = stubWrite();
    const res = await request(app)
      .patch(`${api}/a1`)
      .set(admin)
      .send({ status: "LOCKED" });
    assert.equal(res.status, 403);
    assert.equal(update.mock.callCount(), 0);
  });

  test("an empty body, unknown role or unknown status is 400", async () => {
    const admin = loginAs("admin");
    const { update } = stubWrite();
    for (const body of [{}, { role: "GOD" }, { status: "BANNED" }]) {
      const res = await request(app).patch(`${api}/u1`).set(admin).send(body);
      assert.equal(res.status, 400);
      assert.equal(res.body.error.code, "VALIDATION_ERROR");
    }
    assert.equal(update.mock.callCount(), 0);
  });

  test("an unknown account is 404", async () => {
    const admin = loginAs("admin");
    stubWrite();
    replace(prisma.user, "findUnique", async ({ where }) =>
      where.id === "a1"
        ? { ...users.admin, email: "a", displayName: "a" }
        : null,
    );
    const res = await request(app)
      .patch(`${api}/nope`)
      .set(admin)
      .send({ role: "READER" });
    assert.equal(res.status, 404);
  });
});
