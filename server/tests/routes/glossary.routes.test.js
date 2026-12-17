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

const term = (over = {}) => ({
  id: "g1",
  novelId: "n1",
  source: "凌风",
  target: "Lăng Phong",
  hanViet: null,
  category: "CHARACTER",
  note: null,
  approved: true,
  ...over,
});

const stubDb = ({ assignees = ["t1"] } = {}) => {
  replace(prisma.novel, "findUnique", async () => ({
    id: "n1",
    coverKey: null,
    updatedAt: new Date(),
    genres: [],
    assignees: assignees.map((id) => ({ role: "TRANSLATOR", user: { id } })),
  }));
  replace(prisma.glossaryTerm, "findUnique", async () => term());
  const findMany = replace(prisma.glossaryTerm, "findMany", async () => [
    term(),
  ]);
  const create = replace(prisma.glossaryTerm, "create", async ({ data }) =>
    term(data),
  );
  const update = replace(prisma.glossaryTerm, "update", async ({ data }) =>
    term(data),
  );
  const del = replace(prisma.glossaryTerm, "delete", async () => term());
  return { findMany, create, update, del };
};

const api = "/api/v1";

describe("authentication and roles", () => {
  const routes = [
    ["get", `${api}/glossary`],
    ["post", `${api}/glossary`],
    ["patch", `${api}/glossary/g1`],
    ["delete", `${api}/glossary/g1`],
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
});

describe("F-GL-01 GET /glossary", () => {
  test("returns { data } and passes the filters", async () => {
    const { findMany } = stubDb();
    const res = await request(app)
      .get(
        `${api}/glossary?novelId=n1&category=CHARACTER&approved=false&q=linh`,
      )
      .set(loginAs("editor"));
    assert.equal(res.status, 200);
    assert.equal(res.body.data[0].id, "g1");
    const { where } = findMany.mock.calls[0].arguments[0];
    assert.equal(where.category, "CHARACTER");
    assert.equal(where.approved, false);
  });

  test("an unknown category is a validation error", async () => {
    stubDb();
    const res = await request(app)
      .get(`${api}/glossary?novelId=n1&category=NOPE`)
      .set(loginAs("editor"));
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "VALIDATION_ERROR");
  });

  test("an invalid approved value is a validation error", async () => {
    stubDb();
    const res = await request(app)
      .get(`${api}/glossary?novelId=n1&approved=maybe`)
      .set(loginAs("editor"));
    assert.equal(res.status, 400);
  });

  test("an assigned translator can list", async () => {
    stubDb();
    const res = await request(app)
      .get(`${api}/glossary?novelId=n1`)
      .set(loginAs("translator"));
    assert.equal(res.status, 200);
  });

  test("an unassigned translator gets 403", async () => {
    stubDb({ assignees: [] });
    const res = await request(app)
      .get(`${api}/glossary?novelId=n1`)
      .set(loginAs("translator"));
    assert.equal(res.status, 403);
  });
});

describe("novelId is required", () => {
  test("GET /glossary without novelId is a validation error", async () => {
    stubDb();
    const res = await request(app)
      .get(`${api}/glossary`)
      .set(loginAs("editor"));
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "VALIDATION_ERROR");
  });

  test("POST /glossary without novelId is a validation error", async () => {
    const { create } = stubDb();
    const res = await request(app)
      .post(`${api}/glossary`)
      .set(loginAs("editor"))
      .send({ source: "a", target: "b" });
    assert.equal(res.status, 400);
    assert.equal(create.mock.callCount(), 0);
  });
});

describe("F-GL-01 POST /glossary", () => {
  test("creates a term with 201 and defaults the category to OTHER", async () => {
    const { create } = stubDb();
    const res = await request(app)
      .post(`${api}/glossary`)
      .set(loginAs("translator"))
      .send({ novelId: "n1", source: " 凌风 ", target: "Lăng Phong" });
    assert.equal(res.status, 201);
    const { data } = create.mock.calls[0].arguments[0];
    assert.equal(data.source, "凌风");
    assert.equal(data.category, "OTHER");
    assert.equal(data.novelId, "n1");
  });

  test("accepts every documented field", async () => {
    const { create } = stubDb();
    const res = await request(app)
      .post(`${api}/glossary`)
      .set(loginAs("editor"))
      .send({
        novelId: "n1",
        source: "凌风",
        target: "Lăng Phong",
        hanViet: "Lăng Phong",
        category: "CHARACTER",
        note: "Nhân vật chính",
      });
    assert.equal(res.status, 201);
    assert.equal(create.mock.calls[0].arguments[0].data.note, "Nhân vật chính");
  });

  test("source and target are required", async () => {
    const { create } = stubDb();
    const res = await request(app)
      .post(`${api}/glossary`)
      .set(loginAs("editor"))
      .send({ novelId: "n1", source: "凌风" });
    assert.equal(res.status, 400);
    assert.equal(create.mock.callCount(), 0);
  });

  test("an invalid category is rejected", async () => {
    stubDb();
    const res = await request(app)
      .post(`${api}/glossary`)
      .set(loginAs("editor"))
      .send({ novelId: "n1", source: "a", target: "b", category: "NOPE" });
    assert.equal(res.status, 400);
  });

  test("a duplicate source is 409", async () => {
    stubDb();
    replace(prisma.glossaryTerm, "create", async () => {
      throw Object.assign(new Error("dup"), { code: "P2002" });
    });
    const res = await request(app)
      .post(`${api}/glossary`)
      .set(loginAs("editor"))
      .send({ novelId: "n1", source: "凌风", target: "x" });
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, "CONFLICT");
  });

  test("an unassigned translator gets 403 and nothing is written", async () => {
    const { create } = stubDb({ assignees: [] });
    const res = await request(app)
      .post(`${api}/glossary`)
      .set(loginAs("translator"))
      .send({ novelId: "n1", source: "a", target: "b" });
    assert.equal(res.status, 403);
    assert.equal(create.mock.callCount(), 0);
  });
});

describe("F-GL-01 / F-GL-04 PATCH /glossary/:termId", () => {
  test("F-GL-04 approves a suggestion", async () => {
    const { update } = stubDb();
    const res = await request(app)
      .patch(`${api}/glossary/g1`)
      .set(loginAs("translator"))
      .send({ approved: true });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.approved, true);
    assert.deepEqual(update.mock.calls[0].arguments[0].data, {
      approved: true,
    });
  });

  test("edits a single field", async () => {
    const { update } = stubDb();
    const res = await request(app)
      .patch(`${api}/glossary/g1`)
      .set(loginAs("editor"))
      .send({ target: "Lăng Phong" });
    assert.equal(res.status, 200);
    assert.deepEqual(update.mock.calls[0].arguments[0].data, {
      target: "Lăng Phong",
    });
  });

  test("an empty body is rejected", async () => {
    const { update } = stubDb();
    const res = await request(app)
      .patch(`${api}/glossary/g1`)
      .set(loginAs("editor"))
      .send({});
    assert.equal(res.status, 400);
    assert.equal(update.mock.callCount(), 0);
  });

  test("approved must be a boolean", async () => {
    stubDb();
    const res = await request(app)
      .patch(`${api}/glossary/g1`)
      .set(loginAs("editor"))
      .send({ approved: "yes" });
    assert.equal(res.status, 400);
  });

  test("an unknown term is 404", async () => {
    stubDb();
    replace(prisma.glossaryTerm, "findUnique", async () => null);
    const res = await request(app)
      .patch(`${api}/glossary/gx`)
      .set(loginAs("editor"))
      .send({ note: "x" });
    assert.equal(res.status, 404);
  });

  test("an unassigned translator gets 403", async () => {
    const { update } = stubDb({ assignees: [] });
    const res = await request(app)
      .patch(`${api}/glossary/g1`)
      .set(loginAs("translator"))
      .send({ approved: true });
    assert.equal(res.status, 403);
    assert.equal(update.mock.callCount(), 0);
  });
});

describe("F-GL-01 / F-GL-04 DELETE /glossary/:termId", () => {
  test("deletes the term", async () => {
    const { del } = stubDb();
    const res = await request(app)
      .delete(`${api}/glossary/g1`)
      .set(loginAs("translator"));
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data, { deleted: true });
    assert.equal(del.mock.callCount(), 1);
  });

  test("an unknown term is 404", async () => {
    const { del } = stubDb();
    replace(prisma.glossaryTerm, "findUnique", async () => null);
    const res = await request(app)
      .delete(`${api}/glossary/gx`)
      .set(loginAs("editor"));
    assert.equal(res.status, 404);
    assert.equal(del.mock.callCount(), 0);
  });

  test("an unassigned translator gets 403", async () => {
    const { del } = stubDb({ assignees: [] });
    const res = await request(app)
      .delete(`${api}/glossary/g1`)
      .set(loginAs("translator"));
    assert.equal(res.status, 403);
    assert.equal(del.mock.callCount(), 0);
  });
});
