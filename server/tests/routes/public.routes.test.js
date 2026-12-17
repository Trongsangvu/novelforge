import "../helpers/env.js";

import assert from "node:assert/strict";
import { afterEach, before, describe, test } from "node:test";

import request from "supertest";

import { replace, restoreAll } from "../helpers/stub.js";

let app;
let prisma;

before(async () => {
  prisma = (await import("../../configs/prisma-client.js")).default;
  app = (await import("../../app.js")).default;
});

afterEach(restoreAll);

const api = "/api/v1";

const card = (id) => ({
  id,
  slug: `truyen-${id}`,
  title: `Truyện ${id}`,
  author: null,
  status: "ONGOING",
  coverKey: null,
  updatedAt: new Date(),
  genres: [],
  _count: { chapters: 1 },
});

describe("public endpoints need no login", () => {
  test("GET /novels works without a token", async () => {
    replace(prisma.novel, "findMany", async () => [card("n1")]);
    const res = await request(app).get(`${api}/novels`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data[0].slug, "truyen-n1");
    assert.deepEqual(res.body.meta, { nextCursor: null, limit: 20 });
  });
});

describe("F-RD-02 GET /novels validation", () => {
  test("unknown sort, status or oversized limit is 400", async () => {
    for (const qs of ["sort=random", "status=NOPE", "limit=1000"]) {
      const res = await request(app).get(`${api}/novels?${qs}`);
      assert.equal(res.status, 400);
      assert.equal(res.body.error.code, "VALIDATION_ERROR");
    }
  });
});

describe("F-RD-01 fixed paths are not treated as a slug", () => {
  test("/novels/featured returns a list, not a novel lookup", async () => {
    const findMany = replace(prisma.novel, "findMany", async () => [
      card("n1"),
    ]);
    const findFirst = replace(prisma.novel, "findFirst", async () => null);
    const res = await request(app).get(`${api}/novels/featured`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 1);
    assert.equal(findFirst.mock.callCount(), 0);
    assert.equal(findMany.mock.callCount(), 1);
  });

  test("/novels/rankings accepts a period and rejects an unknown one", async () => {
    replace(prisma.readingProgress, "groupBy", async () => []);
    replace(prisma.novel, "findMany", async () => []);
    const ok = await request(app).get(`${api}/novels/rankings?period=month`);
    assert.equal(ok.status, 200);
    assert.deepEqual(ok.body.data, []);
    const bad = await request(app).get(`${api}/novels/rankings?period=year`);
    assert.equal(bad.status, 400);
  });

  test("/genres and /updates respond", async () => {
    replace(prisma.genre, "findMany", async () => [
      { id: "g1", name: "Kiếm hiệp", slug: "kiem-hiep" },
    ]);
    replace(prisma.chapter, "findMany", async () => []);
    const genres = await request(app).get(`${api}/public/genres`);
    assert.equal(genres.status, 200);
    assert.equal(genres.body.data[0].slug, "kiem-hiep");
    const updates = await request(app).get(`${api}/public/updates?limit=5`);
    assert.equal(updates.status, 200);
    const tooMany = await request(app).get(`${api}/public/updates?limit=0`);
    assert.equal(tooMany.status, 400);
  });
});

describe("F-RD-02 novel detail and table of contents", () => {
  test("an unknown novel is 404 for detail, chapters and reading", async () => {
    replace(prisma.novel, "findFirst", async () => null);
    for (const path of [
      "/novels/x",
      "/novels/x/chapters",
      "/novels/x/chapters/1",
    ]) {
      const res = await request(app).get(`${api}${path}`);
      assert.equal(res.status, 404, path);
      assert.equal(res.body.error.code, "NOT_FOUND");
    }
  });

  test("table of contents returns published chapters with nextFrom", async () => {
    replace(prisma.novel, "findFirst", async () => ({ id: "n1" }));
    replace(prisma.chapter, "findMany", async () => [
      { number: 1, title: "A", publishedAt: new Date() },
    ]);
    const res = await request(app).get(
      `${api}/novels/s/chapters?from=1&limit=5`,
    );
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.meta, { nextFrom: null, limit: 5 });
  });
});

describe("F-RD-03 GET /novels/:slug/chapters/:number", () => {
  test("returns the published chapter content", async () => {
    replace(prisma.novel, "findFirst", async () => ({
      id: "n1",
      slug: "s",
      title: "T",
      assignees: [],
    }));
    replace(prisma.chapter, "findFirst", async ({ where }) =>
      where.number?.lt || where.number?.gt
        ? null
        : {
            number: 1,
            title: "Một",
            publishedAt: new Date(),
            translations: [{ content: { type: "doc" }, translator: null }],
          },
    );
    const res = await request(app).get(`${api}/novels/s/chapters/1`);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data.chapter.content, { type: "doc" });
    assert.equal(res.body.data.prev, null);
  });

  test("a non-numeric or zero chapter number is 400", async () => {
    for (const n of ["abc", "0", "-1", "1.5"]) {
      const res = await request(app).get(`${api}/novels/s/chapters/${n}`);
      assert.equal(res.status, 400, n);
    }
  });
});
