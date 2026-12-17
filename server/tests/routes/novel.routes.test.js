import "../helpers/env.js";

import assert from "node:assert/strict";
import { afterEach, before, describe, test } from "node:test";

import sharp from "sharp";
import request from "supertest";

import { replace, restoreAll } from "../helpers/stub.js";

let app;
let prisma;
let storage;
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
  storage = (await import("../../integrations/storage/r2.storage.js")).default;
  app = (await import("../../app.js")).default;
  tokens = Object.fromEntries(
    Object.entries(users).map(([name, u]) => [name, signAccessToken(u.id)]),
  );
});

afterEach(restoreAll);

// Authentication loads the user from the database on every request.
const loginAs = (name) => {
  const user = users[name];
  replace(prisma.user, "findUnique", async ({ where }) =>
    where.id === user.id
      ? { ...user, email: "x@example.com", displayName: name, status: "ACTIVE" }
      : null,
  );
  return { Authorization: `Bearer ${tokens[name]}` };
};

const dbNovel = (over = {}) => ({
  id: "n1",
  slug: "kiem-khach",
  originalTitle: "x",
  title: "Kiếm Khách",
  status: "ONGOING",
  coverKey: null,
  updatedAt: new Date(),
  genres: [],
  assignees: [],
  ...over,
});

const validBody = { originalTitle: "北方剑客", title: "Kiếm Khách Phương Bắc" };

describe("authentication and roles", () => {
  const routes = [
    ["get", "/api/v1/novels/manage"],
    ["post", "/api/v1/novels"],
    ["get", "/api/v1/novels/manage/n1"],
    ["patch", "/api/v1/novels/n1"],
    ["delete", "/api/v1/novels/n1"],
    ["post", "/api/v1/novels/n1/cover"],
    ["put", "/api/v1/novels/n1/assignees"],
  ];

  for (const [method, path] of routes) {
    test(`${method.toUpperCase()} ${path} without a token is 401`, async () => {
      const res = await request(app)[method](path);
      assert.equal(res.status, 401);
      assert.equal(res.body.error.code, "UNAUTHENTICATED");
    });

    test(`${method.toUpperCase()} ${path} as a reader is 403`, async () => {
      const res = await request(app)[method](path).set(loginAs("reader"));
      assert.equal(res.status, 403);
      assert.equal(res.body.error.code, "FORBIDDEN");
    });
  }

  for (const [method, path] of routes.filter(([m]) => m !== "get")) {
    test(`${method.toUpperCase()} ${path} as a translator is 403`, async () => {
      const res = await request(app)[method](path).set(loginAs("translator"));
      assert.equal(res.status, 403);
    });
  }
});

describe("management reads are not shadowed by the public /:slug route", () => {
  test("GET /novels/manage needs a token (it is not a slug lookup)", async () => {
    const res = await request(app).get("/api/v1/novels/manage");
    assert.equal(res.status, 401);
  });

  test("GET /novels/manage/n1 needs a token", async () => {
    const res = await request(app).get("/api/v1/novels/manage/n1");
    assert.equal(res.status, 401);
  });
});

describe("F-NV-01 POST /novels", () => {
  const stub = () => {
    replace(prisma.novel, "findMany", async () => []);
    return replace(prisma.novel, "create", async ({ data }) =>
      dbNovel({ slug: data.slug }),
    );
  };

  test("creates a novel and returns 201 with the generated slug", async () => {
    stub();
    const res = await request(app)
      .post("/api/v1/novels")
      .set(loginAs("editor"))
      .send(validBody);
    assert.equal(res.status, 201);
    assert.equal(res.body.data.slug, "kiem-khach-phuong-bac");
  });

  test("original title is required", async () => {
    const create = stub();
    const res = await request(app)
      .post("/api/v1/novels")
      .set(loginAs("editor"))
      .send({ title: "Kiếm Khách" });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "VALIDATION_ERROR");
    assert.equal(res.body.error.details[0].path, "originalTitle");
    assert.equal(create.mock.callCount(), 0);
  });

  test("translated title is required and cannot be blank", async () => {
    const create = stub();
    const res = await request(app)
      .post("/api/v1/novels")
      .set(loginAs("admin"))
      .send({ originalTitle: "北方剑客", title: "   " });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.details[0].path, "title");
    assert.equal(create.mock.callCount(), 0);
  });

  test("F-NV-06 an unknown AI provider is rejected", async () => {
    stub();
    const res = await request(app)
      .post("/api/v1/novels")
      .set(loginAs("editor"))
      .send({ ...validBody, defaultProvider: "skynet" });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.details[0].path, "defaultProvider");
  });

  test("F-NV-06 provider, style and auto-translate are accepted", async () => {
    const create = stub();
    const res = await request(app)
      .post("/api/v1/novels")
      .set(loginAs("editor"))
      .send({
        ...validBody,
        defaultProvider: "gemini",
        style: "tiên hiệp",
        autoTranslate: true,
      });
    assert.equal(res.status, 201);
    const { data } = create.mock.calls[0].arguments[0];
    assert.deepEqual(
      [data.defaultProvider, data.style, data.autoTranslate],
      ["gemini", "tiên hiệp", true],
    );
  });
});

describe("F-NV-04 GET /novels/manage", () => {
  test("returns { data, meta } with progress; query is validated", async () => {
    replace(prisma.novel, "findMany", async () => [dbNovel()]);
    replace(prisma.chapter, "groupBy", async () => []);

    const ok = await request(app)
      .get("/api/v1/novels/manage?status=ONGOING&limit=10")
      .set(loginAs("translator"));
    assert.equal(ok.status, 200);
    assert.equal(ok.body.data[0].progress.totalChapters, 0);
    assert.deepEqual(ok.body.meta, { nextCursor: null, limit: 10 });

    const bad = await request(app)
      .get("/api/v1/novels/manage?status=NOPE&limit=1000")
      .set(loginAs("translator"));
    assert.equal(bad.status, 400);
    assert.equal(bad.body.error.code, "VALIDATION_ERROR");
  });
});

describe("F-NV-05 GET /novels/manage/:id", () => {
  test("an unassigned translator gets 403, an editor gets 200", async () => {
    replace(prisma.novel, "findUnique", async () => dbNovel());
    replace(prisma.chapter, "groupBy", async () => []);

    const denied = await request(app)
      .get("/api/v1/novels/manage/n1")
      .set(loginAs("translator"));
    assert.equal(denied.status, 403);

    const ok = await request(app)
      .get("/api/v1/novels/manage/n1")
      .set(loginAs("editor"));
    assert.equal(ok.status, 200);
    assert.equal(ok.body.data.progress.totalChapters, 0);
  });

  test("an unknown id is 404", async () => {
    replace(prisma.novel, "findUnique", async () => null);
    const res = await request(app)
      .get("/api/v1/novels/manage/zz")
      .set(loginAs("editor"));
    assert.equal(res.status, 404);
    assert.equal(res.body.error.code, "NOT_FOUND");
  });
});

describe("F-NV-02 PATCH /novels/:id", () => {
  test("an empty body is rejected", async () => {
    const res = await request(app)
      .patch("/api/v1/novels/n1")
      .set(loginAs("editor"))
      .send({});
    assert.equal(res.status, 400);
  });

  test("updates the given fields", async () => {
    replace(prisma.novel, "findUnique", async () => ({ id: "n1" }));
    const update = replace(prisma.novel, "update", async () =>
      dbNovel({ status: "COMPLETED" }),
    );
    const res = await request(app)
      .patch("/api/v1/novels/n1")
      .set(loginAs("editor"))
      .send({ status: "COMPLETED", defaultProvider: null });
    assert.equal(res.status, 200);
    assert.deepEqual(update.mock.calls[0].arguments[0].data, {
      status: "COMPLETED",
      defaultProvider: null,
    });
  });
});

describe("F-NV-02 POST /novels/:id/cover", () => {
  const png = () =>
    sharp({
      create: { width: 20, height: 20, channels: 3, background: "#00c" },
    })
      .png()
      .toBuffer();

  const stubCover = () => {
    replace(prisma.novel, "findUnique", async () => ({ id: "n1" }));
    replace(prisma.novel, "update", async ({ data }) =>
      dbNovel({ coverKey: data.coverKey }),
    );
    return replace(storage, "putObject", async () => {});
  };

  test("a valid image is stored as WebP on R2", async () => {
    const put = stubCover();
    const res = await request(app)
      .post("/api/v1/novels/n1/cover")
      .set(loginAs("editor"))
      .attach("file", await png(), {
        filename: "cover.png",
        contentType: "image/png",
      });
    assert.equal(res.status, 200);
    assert.match(res.body.data.coverUrl, /covers\/n1\.webp/);
    assert.equal(put.mock.calls[0].arguments[0], "covers/n1.webp");
  });

  test("a file over 5 MB is rejected with 413 and not stored", async () => {
    const put = stubCover();
    const res = await request(app)
      .post("/api/v1/novels/n1/cover")
      .set(loginAs("editor"))
      .attach("file", Buffer.alloc(5 * 1024 * 1024 + 1), {
        filename: "big.png",
        contentType: "image/png",
      });
    assert.equal(res.status, 413);
    assert.equal(res.body.error.code, "PAYLOAD_TOO_LARGE");
    assert.equal(put.mock.callCount(), 0);
  });

  test("a non-image file is rejected with 400", async () => {
    const put = stubCover();
    const res = await request(app)
      .post("/api/v1/novels/n1/cover")
      .set(loginAs("editor"))
      .attach("file", Buffer.from("hello"), {
        filename: "a.png",
        contentType: "image/png",
      });
    assert.equal(res.status, 400);
    assert.equal(put.mock.callCount(), 0);
  });

  test("a request without the file field is rejected with 400", async () => {
    stubCover();
    const res = await request(app)
      .post("/api/v1/novels/n1/cover")
      .set(loginAs("editor"))
      .send({});
    assert.equal(res.status, 400);
  });

  test("a file in the wrong field name is rejected with 400", async () => {
    const put = stubCover();
    const res = await request(app)
      .post("/api/v1/novels/n1/cover")
      .set(loginAs("editor"))
      .attach("image", await png(), {
        filename: "cover.png",
        contentType: "image/png",
      });
    assert.equal(res.status, 400);
    assert.equal(put.mock.callCount(), 0);
  });
});

describe("F-NV-03 DELETE /novels/:id", () => {
  test("deletes and confirms", async () => {
    replace(prisma.novel, "findUnique", async () => ({ coverKey: null }));
    const del = replace(prisma.novel, "delete", async () => ({}));
    const res = await request(app)
      .delete("/api/v1/novels/n1")
      .set(loginAs("editor"));
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { data: { deleted: true } });
    assert.equal(del.mock.callCount(), 1);
  });

  test("an unknown id is 404", async () => {
    replace(prisma.novel, "findUnique", async () => null);
    const res = await request(app)
      .delete("/api/v1/novels/zz")
      .set(loginAs("admin"));
    assert.equal(res.status, 404);
  });
});

describe("F-NV-05 PUT /novels/:id/assignees", () => {
  test("rejects a role other than TRANSLATOR / EDITOR", async () => {
    const res = await request(app)
      .put("/api/v1/novels/n1/assignees")
      .set(loginAs("editor"))
      .send({ assignees: [{ userId: "u1", role: "ADMIN" }] });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "VALIDATION_ERROR");
  });

  test("rejects a body without the assignees array", async () => {
    const res = await request(app)
      .put("/api/v1/novels/n1/assignees")
      .set(loginAs("editor"))
      .send({});
    assert.equal(res.status, 400);
  });

  test("assigns translators and editors", async () => {
    replace(prisma.novel, "findUnique", async () => dbNovel());
    replace(prisma.user, "findMany", async () => [
      { id: "u1", role: "TRANSLATOR" },
    ]);
    replace(prisma.novelAssignee, "deleteMany", async () => ({}));
    replace(prisma.novelAssignee, "createMany", async () => ({}));
    replace(prisma, "$transaction", async (ops) => Promise.all(ops));
    const res = await request(app)
      .put("/api/v1/novels/n1/assignees")
      .set(loginAs("editor"))
      .send({ assignees: [{ userId: "u1", role: "TRANSLATOR" }] });
    assert.equal(res.status, 200);
  });
});
