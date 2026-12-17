import "../helpers/env.js";

import assert from "node:assert/strict";
import { afterEach, before, describe, test } from "node:test";

import request from "supertest";

import { replace, restoreAll } from "../helpers/stub.js";

let app;
let prisma;
let tokens;

const users = {
  admin: { id: "a1", role: "ADMIN" },
  editor: { id: "e1", role: "EDITOR" },
  translator: { id: "t1", role: "TRANSLATOR" },
  reader: { id: "r1", role: "READER" },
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
      ? { ...user, email: "x@example.com", displayName: name, status: "ACTIVE" }
      : null,
  );
  return { Authorization: `Bearer ${tokens[name]}` };
};

const chapter = (over = {}) => ({
  id: "c1",
  novelId: "n1",
  number: 1,
  title: "Chương 1",
  status: "REVIEW",
  publishedAt: null,
  ...over,
});

const stubDb = ({ ch = chapter(), assignees = ["t1"], updated = 1 } = {}) => {
  replace(prisma.novel, "findUnique", async () => ({
    id: "n1",
    coverKey: null,
    updatedAt: new Date(),
    genres: [],
    assignees: assignees.map((id) => ({ role: "TRANSLATOR", user: { id } })),
  }));
  replace(prisma.chapter, "findUnique", async () => ch);
  replace(prisma.chapter, "findMany", async () => [ch]);
  replace(prisma.chapter, "update", async ({ data }) => ({ ...ch, ...data }));
  const updateMany = replace(prisma.chapter, "updateMany", async () => ({
    count: updated,
  }));
  replace(prisma.translation, "updateMany", async () => ({ count: 1 }));
  return { updateMany };
};

const api = "/api/v1";

describe("authentication and roles", () => {
  const routes = [
    ["get", `${api}/novels/manage/n1/chapters`],
    ["get", `${api}/chapters/c1`],
    ["patch", `${api}/chapters/c1`],
    ["post", `${api}/chapters/c1/submit`],
    ["post", `${api}/chapters/c1/review`],
  ];

  for (const [method, path] of routes) {
    test(`${method.toUpperCase()} ${path} without a token is 401`, async () => {
      const res = await request(app)[method](path);
      assert.equal(res.status, 401);
    });

    test(`${method.toUpperCase()} ${path} as a reader is 403`, async () => {
      const res = await request(app)[method](path).set(loginAs("reader"));
      assert.equal(res.status, 403);
    });
  }

  test("F-WF-02 a translator cannot review", async () => {
    const { updateMany } = stubDb();
    const res = await request(app)
      .post(`${api}/chapters/c1/review`)
      .set(loginAs("translator"))
      .send({ action: "approve" });
    assert.equal(res.status, 403);
    assert.equal(updateMany.mock.callCount(), 0);
  });
});

describe("F-CH-01 GET /novels/manage/:id/chapters", () => {
  test("returns { data, meta } for an editor", async () => {
    stubDb();
    const res = await request(app)
      .get(`${api}/novels/manage/n1/chapters?status=REVIEW&from=1&limit=10`)
      .set(loginAs("editor"));
    assert.equal(res.status, 200);
    assert.equal(res.body.data[0].id, "c1");
    assert.deepEqual(res.body.meta, { nextFrom: null, limit: 10 });
  });

  test("an unknown status filter is a validation error", async () => {
    stubDb();
    const res = await request(app)
      .get(`${api}/novels/manage/n1/chapters?status=NOPE`)
      .set(loginAs("editor"));
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "VALIDATION_ERROR");
  });

  test("limit above the maximum is rejected", async () => {
    stubDb();
    const res = await request(app)
      .get(`${api}/novels/manage/n1/chapters?limit=1000`)
      .set(loginAs("editor"));
    assert.equal(res.status, 400);
  });

  test("an unassigned translator gets 403", async () => {
    stubDb({ assignees: [] });
    const res = await request(app)
      .get(`${api}/novels/manage/n1/chapters`)
      .set(loginAs("translator"));
    assert.equal(res.status, 403);
  });
});

describe("F-CH-02 GET /chapters/:id", () => {
  test("returns content and current translation", async () => {
    stubDb({
      ch: chapter({
        content: { cleanText: "原文" },
        translations: [{ id: "tr1" }],
      }),
    });
    const res = await request(app)
      .get(`${api}/chapters/c1`)
      .set(loginAs("translator"));
    assert.equal(res.status, 200);
    assert.equal(res.body.data.content.cleanText, "原文");
    assert.equal(res.body.data.translation.id, "tr1");
  });

  test("unassigned translator gets 403, unknown chapter 404", async () => {
    stubDb({ assignees: [] });
    const denied = await request(app)
      .get(`${api}/chapters/c1`)
      .set(loginAs("translator"));
    assert.equal(denied.status, 403);

    replace(prisma.chapter, "findUnique", async () => null);
    const missing = await request(app)
      .get(`${api}/chapters/zzz`)
      .set(loginAs("editor"));
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.code, "NOT_FOUND");
  });
});

describe("F-CH-03 PATCH /chapters/:id", () => {
  test("updates the title", async () => {
    stubDb();
    const res = await request(app)
      .patch(`${api}/chapters/c1`)
      .set(loginAs("translator"))
      .send({ title: "Tiêu đề mới" });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.title, "Tiêu đề mới");
  });

  test("a blank or missing title is rejected", async () => {
    stubDb();
    for (const body of [{ title: "   " }, {}]) {
      const res = await request(app)
        .patch(`${api}/chapters/c1`)
        .set(loginAs("editor"))
        .send(body);
      assert.equal(res.status, 400);
      assert.equal(res.body.error.code, "VALIDATION_ERROR");
    }
  });
});

describe("F-WF-01 POST /chapters/:id/submit", () => {
  test("moves an EDITING chapter to REVIEW", async () => {
    const { updateMany } = stubDb({ ch: chapter({ status: "EDITING" }) });
    const res = await request(app)
      .post(`${api}/chapters/c1/submit`)
      .set(loginAs("translator"));
    assert.equal(res.status, 200);
    assert.equal(updateMany.mock.calls[0].arguments[0].data.status, "REVIEW");
  });

  test("a chapter in another status is 409", async () => {
    stubDb({ ch: chapter({ status: "RAW" }), updated: 0 });
    const res = await request(app)
      .post(`${api}/chapters/c1/submit`)
      .set(loginAs("translator"));
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, "CONFLICT");
  });
});

describe("F-WF-02 POST /chapters/:id/review", () => {
  test("approve publishes the chapter", async () => {
    const { updateMany } = stubDb();
    const res = await request(app)
      .post(`${api}/chapters/c1/review`)
      .set(loginAs("editor"))
      .send({ action: "approve" });
    assert.equal(res.status, 200);
    assert.equal(
      updateMany.mock.calls[0].arguments[0].data.status,
      "PUBLISHED",
    );
  });

  test("reject with a note returns the chapter to EDITING", async () => {
    const { updateMany } = stubDb();
    const res = await request(app)
      .post(`${api}/chapters/c1/review`)
      .set(loginAs("admin"))
      .send({ action: "reject", note: "Xưng hô chưa thống nhất" });
    assert.equal(res.status, 200);
    assert.equal(updateMany.mock.calls[0].arguments[0].data.status, "EDITING");
  });

  test("reject without a note, or an unknown action, is 400", async () => {
    const { updateMany } = stubDb();
    for (const body of [
      { action: "reject" },
      { action: "reject", note: " " },
      { action: "nuke" },
      {},
    ]) {
      const res = await request(app)
        .post(`${api}/chapters/c1/review`)
        .set(loginAs("editor"))
        .send(body);
      assert.equal(res.status, 400);
    }
    assert.equal(updateMany.mock.callCount(), 0);
  });

  test("a chapter not in REVIEW is 409", async () => {
    stubDb({ ch: chapter({ status: "EDITING" }), updated: 0 });
    const res = await request(app)
      .post(`${api}/chapters/c1/review`)
      .set(loginAs("editor"))
      .send({ action: "approve" });
    assert.equal(res.status, 409);
  });
});
