import "../helpers/env.js";

import assert from "node:assert/strict";
import { afterEach, before, describe, test } from "node:test";

import request from "supertest";

import { replace, restoreAll } from "../helpers/stub.js";

let app;
let prisma;
let tokens;

const users = {
  reader: { id: "r1", role: "READER", status: "ACTIVE" },
  locked: { id: "l1", role: "READER", status: "LOCKED" },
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
  replace(prisma.user, "findUnique", async () => ({
    ...user,
    email: "x@example.com",
    displayName: name,
  }));
  return { Authorization: `Bearer ${tokens[name]}` };
};

const api = "/api/v1/me";

describe("authentication", () => {
  for (const [method, path] of [
    ["get", "/bookmarks"],
    ["put", "/bookmarks/n1"],
    ["delete", "/bookmarks/n1"],
    ["get", "/history"],
    ["put", "/progress"],
  ]) {
    test(`${method.toUpperCase()} /me${path} without a token is 401`, async () => {
      const call = request(app)[method](`${api}${path}`);
      const res = await call.send({});
      assert.equal(res.status, 401);
      assert.equal(res.body.error.code, "UNAUTHENTICATED");
    });
  }

  test("a locked account is rejected even with a valid token", async () => {
    const res = await request(app).get(`${api}/history`).set(loginAs("locked"));
    assert.equal(res.status, 401);
  });
});

describe("F-RD-05 bookmarks and history", () => {
  test("a reader can bookmark, then remove", async () => {
    const reader = loginAs("reader");
    replace(prisma.novel, "findFirst", async () => ({ id: "n1" }));
    replace(prisma.bookmark, "upsert", async () => ({}));
    replace(prisma.bookmark, "deleteMany", async () => ({ count: 1 }));
    const add = await request(app).put(`${api}/bookmarks/n1`).set(reader);
    assert.equal(add.status, 200);
    assert.deepEqual(add.body.data, { novelId: "n1", bookmarked: true });
    const del = await request(app).delete(`${api}/bookmarks/n1`).set(reader);
    assert.equal(del.status, 200);
    assert.equal(del.body.data.bookmarked, false);
  });

  test("bookmarking a missing novel is 404", async () => {
    const reader = loginAs("reader");
    replace(prisma.novel, "findFirst", async () => null);
    const res = await request(app).put(`${api}/bookmarks/zzz`).set(reader);
    assert.equal(res.status, 404);
  });

  test("lists return { data, meta } and reject a bad limit", async () => {
    const reader = loginAs("reader");
    replace(prisma.bookmark, "findMany", async () => []);
    replace(prisma.readingProgress, "findMany", async () => []);
    for (const path of ["/bookmarks", "/history"]) {
      const ok = await request(app).get(`${api}${path}`).set(reader);
      assert.equal(ok.status, 200);
      assert.deepEqual(ok.body.meta, { nextCursor: null, limit: 20 });
      const bad = await request(app).get(`${api}${path}?limit=0`).set(reader);
      assert.equal(bad.status, 400);
    }
  });
});

describe("F-RD-04 PUT /me/progress", () => {
  const body = { novelId: "n1", chapterId: "c1", position: 0.42 };

  test("saves the position", async () => {
    const reader = loginAs("reader");
    replace(prisma.chapter, "findFirst", async () => ({ id: "c1" }));
    replace(prisma.readingProgress, "upsert", async ({ create }) => ({
      ...create,
      updatedAt: new Date(),
    }));
    const res = await request(app)
      .put(`${api}/progress`)
      .set(reader)
      .send(body);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.position, 0.42);
    assert.equal(res.body.data.chapterId, "c1");
  });

  test("a position outside 0..1 or missing fields is 400 and nothing is written", async () => {
    const reader = loginAs("reader");
    const upsert = replace(prisma.readingProgress, "upsert", async () => ({}));
    for (const bad of [
      { ...body, position: 1.5 },
      { ...body, position: -0.1 },
      { ...body, position: "0.4" },
      { novelId: "n1", position: 0.1 },
      {},
    ]) {
      const res = await request(app)
        .put(`${api}/progress`)
        .set(reader)
        .send(bad);
      assert.equal(res.status, 400);
      assert.equal(res.body.error.code, "VALIDATION_ERROR");
    }
    assert.equal(upsert.mock.callCount(), 0);
  });

  test("an unpublished chapter is 404", async () => {
    const reader = loginAs("reader");
    replace(prisma.chapter, "findFirst", async () => null);
    const res = await request(app)
      .put(`${api}/progress`)
      .set(reader)
      .send(body);
    assert.equal(res.status, 404);
  });
});
