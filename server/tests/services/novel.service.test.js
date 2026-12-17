import "../helpers/env.js";

import assert from "node:assert/strict";
import { afterEach, before, describe, test } from "node:test";

import sharp from "sharp";

import { replace, restoreAll } from "../helpers/stub.js";

let novelService;
let prisma;
let storage;

before(async () => {
  prisma = (await import("../../configs/prisma-client.js")).default;
  storage = (await import("../../integrations/storage/r2.storage.js")).default;
  novelService = (await import("../../services/novel.service.js")).default;
});

afterEach(restoreAll);

const editor = { id: "e1", role: "EDITOR" };
const admin = { id: "a1", role: "ADMIN" };
const translator = { id: "t1", role: "TRANSLATOR" };

const dbNovel = (over = {}) => ({
  id: "n1",
  slug: "kiem-khach",
  originalTitle: "北方剑客",
  title: "Kiếm Khách",
  status: "ONGOING",
  coverKey: null,
  updatedAt: new Date("2026-01-01T00:00:00Z"),
  genres: [],
  assignees: [],
  ...over,
});

const png = () =>
  sharp({ create: { width: 40, height: 60, channels: 3, background: "#c00" } })
    .png()
    .toBuffer();

describe("F-NV-01 create novel", () => {
  const stubCreate = ({ slugs = [], genres = 0, createImpl } = {}) => ({
    findMany: replace(prisma.novel, "findMany", async () =>
      slugs.map((slug) => ({ slug })),
    ),
    count: replace(prisma.genre, "count", async () => genres),
    create: replace(
      prisma.novel,
      "create",
      createImpl ?? (async ({ data }) => dbNovel({ slug: data.slug })),
    ),
  });

  test("slug is generated from the Vietnamese title without diacritics", async () => {
    const db = stubCreate();
    await novelService.create(editor, {
      originalTitle: "北方剑客",
      title: "Kiếm Khách Phương Bắc — Đại Đạo!",
      genreIds: [],
    });
    assert.equal(
      db.create.mock.calls[0].arguments[0].data.slug,
      "kiem-khach-phuong-bac-dai-dao",
    );
  });

  test("a title that matches a reserved path segment never becomes that slug", async () => {
    for (const title of ["Manage", "Featured", "Rankings"]) {
      const db = stubCreate();
      await novelService.create(editor, {
        originalTitle: "x",
        title,
        genreIds: [],
      });
      assert.equal(
        db.create.mock.calls.at(-1).arguments[0].data.slug,
        `${title.toLowerCase()}-2`,
      );
    }
  });

  test("a taken slug gets a numeric suffix", async () => {
    const db = stubCreate({ slugs: ["kiem-khach", "kiem-khach-2"] });
    await novelService.create(editor, {
      originalTitle: "x",
      title: "Kiếm Khách",
      genreIds: [],
    });
    assert.equal(
      db.create.mock.calls[0].arguments[0].data.slug,
      "kiem-khach-3",
    );
  });

  test("losing a slug race (P2002) retries with a fresh slug instead of failing", async () => {
    let calls = 0;
    const db = stubCreate({
      createImpl: async ({ data }) => {
        calls += 1;
        if (calls === 1)
          throw Object.assign(new Error("dup"), { code: "P2002" });
        return dbNovel({ slug: data.slug });
      },
    });
    await novelService.create(editor, {
      originalTitle: "x",
      title: "Kiếm Khách",
      genreIds: [],
    });
    assert.equal(db.create.mock.callCount(), 2);
  });

  test("persistent slug conflicts end in CONFLICT", async () => {
    stubCreate({
      createImpl: async () => {
        throw Object.assign(new Error("dup"), { code: "P2002" });
      },
    });
    await assert.rejects(
      novelService.create(editor, {
        originalTitle: "x",
        title: "A",
        genreIds: [],
      }),
      { code: "CONFLICT" },
    );
  });

  test("unknown genre ids are rejected and nothing is written", async () => {
    const db = stubCreate({ genres: 1 });
    await assert.rejects(
      novelService.create(editor, {
        originalTitle: "x",
        title: "A",
        genreIds: ["g1", "g2"],
      }),
      { code: "VALIDATION_ERROR" },
    );
    assert.equal(db.create.mock.callCount(), 0);
  });

  test("F-NV-06 translation config is stored on create", async () => {
    const db = stubCreate();
    await novelService.create(editor, {
      originalTitle: "x",
      title: "A",
      genreIds: [],
      defaultProvider: "claude",
      style: "tiên hiệp",
      autoTranslate: true,
    });
    const { data } = db.create.mock.calls[0].arguments[0];
    assert.equal(data.defaultProvider, "claude");
    assert.equal(data.style, "tiên hiệp");
    assert.equal(data.autoTranslate, true);
  });
});

describe("F-NV-02 update novel and cover", () => {
  test("update changes fields and replaces genres; the slug is left alone", async () => {
    replace(prisma.novel, "findUnique", async () => ({ id: "n1" }));
    replace(prisma.genre, "count", async () => 2);
    const update = replace(prisma.novel, "update", async () => dbNovel());

    await novelService.update("n1", {
      title: "Tên mới",
      genreIds: ["g1", "g2"],
      autoTranslate: false,
    });

    const { data } = update.mock.calls[0].arguments[0];
    assert.equal(data.title, "Tên mới");
    assert.equal(data.autoTranslate, false);
    assert.equal("slug" in data, false);
    assert.deepEqual(data.genres, {
      deleteMany: {},
      create: [{ genreId: "g1" }, { genreId: "g2" }],
    });
  });

  test("update without genreIds does not touch genres", async () => {
    replace(prisma.novel, "findUnique", async () => ({ id: "n1" }));
    const update = replace(prisma.novel, "update", async () => dbNovel());
    await novelService.update("n1", { style: "huyền huyễn" });
    assert.equal("genres" in update.mock.calls[0].arguments[0].data, false);
  });

  test("update of a missing novel is NOT_FOUND", async () => {
    replace(prisma.novel, "findUnique", async () => null);
    await assert.rejects(novelService.update("zz", { title: "x" }), {
      code: "NOT_FOUND",
    });
  });

  test("cover is converted to WebP, stored under covers/{id}.webp and recorded", async () => {
    replace(prisma.novel, "findUnique", async () => ({ id: "n1" }));
    const put = replace(storage, "putObject", async () => {});
    const update = replace(prisma.novel, "update", async ({ data }) =>
      dbNovel({ coverKey: data.coverKey }),
    );

    const result = await novelService.setCover("n1", { buffer: await png() });

    const [key, body, type] = put.mock.calls[0].arguments;
    assert.equal(key, "covers/n1.webp");
    assert.equal(type, "image/webp");
    assert.equal((await sharp(body).metadata()).format, "webp");
    assert.equal(
      update.mock.calls[0].arguments[0].data.coverKey,
      "covers/n1.webp",
    );
    assert.match(
      result.coverUrl,
      /^https:\/\/cdn\.example\.com\/covers\/n1\.webp\?v=\d+$/,
    );
    assert.equal("coverKey" in result, false);
  });

  test("a file that is not an image is rejected and not uploaded", async () => {
    replace(prisma.novel, "findUnique", async () => ({ id: "n1" }));
    const put = replace(storage, "putObject", async () => {});
    await assert.rejects(
      novelService.setCover("n1", {
        buffer: Buffer.from("<html>not an image</html>"),
      }),
      { code: "VALIDATION_ERROR" },
    );
    assert.equal(put.mock.callCount(), 0);
  });

  test("missing file is rejected", async () => {
    await assert.rejects(novelService.setCover("n1", undefined), {
      code: "VALIDATION_ERROR",
    });
  });

  test("cover upload for a missing novel is NOT_FOUND", async () => {
    replace(prisma.novel, "findUnique", async () => null);
    await assert.rejects(novelService.setCover("zz", { buffer: await png() }), {
      code: "NOT_FOUND",
    });
  });

  test("cover upload without R2 configured fails with STORAGE_NOT_CONFIGURED", async () => {
    replace(prisma.novel, "findUnique", async () => ({ id: "n1" }));
    replace(storage, "isConfigured", () => false);
    await assert.rejects(novelService.setCover("n1", { buffer: await png() }), {
      code: "STORAGE_NOT_CONFIGURED",
    });
  });
});

describe("F-NV-03 delete novel", () => {
  test("deletes the novel (children cascade in the database) and its cover", async () => {
    replace(prisma.novel, "findUnique", async () => ({
      coverKey: "covers/n1.webp",
    }));
    const del = replace(prisma.novel, "delete", async () => ({}));
    const rm = replace(storage, "deleteObject", async () => {});

    await novelService.remove("n1");

    assert.deepEqual(del.mock.calls[0].arguments[0], { where: { id: "n1" } });
    assert.equal(rm.mock.calls[0].arguments[0], "covers/n1.webp");
  });

  test("a failing cover cleanup does not fail the delete", async () => {
    replace(prisma.novel, "findUnique", async () => ({
      coverKey: "covers/n1.webp",
    }));
    replace(prisma.novel, "delete", async () => ({}));
    replace(storage, "deleteObject", async () => {
      throw new Error("r2 down");
    });
    await novelService.remove("n1");
  });

  test("missing novel is NOT_FOUND and nothing is deleted", async () => {
    replace(prisma.novel, "findUnique", async () => null);
    const del = replace(prisma.novel, "delete", async () => ({}));
    await assert.rejects(novelService.remove("zz"), { code: "NOT_FOUND" });
    assert.equal(del.mock.callCount(), 0);
  });
});

describe("F-NV-04 list novels", () => {
  const stubList = (rows = [dbNovel()], counts = []) => ({
    findMany: replace(prisma.novel, "findMany", async () => rows),
    groupBy: replace(prisma.chapter, "groupBy", async () => counts),
  });
  const query = (over = {}) => ({ limit: 20, ...over });
  const where = (db) => db.findMany.mock.calls[0].arguments[0].where;

  test("filters by status, genre and searches both titles case-insensitively", async () => {
    const db = stubList();
    await novelService.list(
      editor,
      query({ status: "PAUSED", genreId: "g1", q: "kiếm" }),
    );
    assert.deepEqual(where(db), {
      status: "PAUSED",
      genres: { some: { genreId: "g1" } },
      OR: [
        { originalTitle: { contains: "kiếm", mode: "insensitive" } },
        { title: { contains: "kiếm", mode: "insensitive" } },
      ],
    });
  });

  test("assignee=me limits an editor to novels assigned to them", async () => {
    const db = stubList();
    await novelService.list(editor, query({ assignee: "me" }));
    assert.deepEqual(where(db).assignees, { some: { userId: "e1" } });
  });

  test("an editor or admin without assignee filter sees every novel", async () => {
    const db = stubList();
    await novelService.list(admin, query());
    assert.equal("assignees" in where(db), false);
  });

  test("F-NV-05 a translator only sees assigned novels, even without a filter", async () => {
    const db = stubList();
    await novelService.list(translator, query());
    assert.deepEqual(where(db).assignees, { some: { userId: "t1" } });
  });

  test("each novel carries translated/total chapter progress", async () => {
    stubList(
      [dbNovel({ id: "n1" }), dbNovel({ id: "n2" })],
      [
        { novelId: "n1", status: "RAW", _count: { _all: 6 } },
        { novelId: "n1", status: "MACHINE_TRANSLATED", _count: { _all: 3 } },
        { novelId: "n1", status: "PUBLISHED", _count: { _all: 1 } },
      ],
    );
    const { items } = await novelService.list(editor, query());
    assert.equal(items[0].progress.translatedChapters, 4);
    assert.equal(items[0].progress.totalChapters, 10);
    assert.equal(items[0].progress.publishedChapters, 1);
    assert.deepEqual(items[1].progress, {
      totalChapters: 0,
      translatedChapters: 0,
      publishedChapters: 0,
      byStatus: {},
    });
  });

  test("pagination returns nextCursor only when more rows exist", async () => {
    stubList([
      dbNovel({ id: "a" }),
      dbNovel({ id: "b" }),
      dbNovel({ id: "c" }),
    ]);
    const first = await novelService.list(editor, query({ limit: 2 }));
    assert.deepEqual(
      first.items.map((n) => n.id),
      ["a", "b"],
    );
    assert.deepEqual(first.meta, { nextCursor: "b", limit: 2 });

    restoreAll();
    stubList([dbNovel({ id: "c" })]);
    const last = await novelService.list(
      editor,
      query({ limit: 2, cursor: "b" }),
    );
    assert.equal(last.meta.nextCursor, null);
  });
});

describe("F-NV-05 assignees and access", () => {
  test("a translator can open an assigned novel and not an unassigned one", async () => {
    replace(prisma.chapter, "groupBy", async () => []);
    const assigned = dbNovel({
      assignees: [
        {
          role: "TRANSLATOR",
          user: { id: "t1", displayName: "T", email: "t@x" },
        },
      ],
    });

    replace(prisma.novel, "findUnique", async () => assigned);
    assert.equal((await novelService.get(translator, "n1")).id, "n1");

    restoreAll();
    replace(prisma.novel, "findUnique", async () => dbNovel());
    await assert.rejects(novelService.get(translator, "n1"), {
      code: "FORBIDDEN",
    });
  });

  test("an editor can open any novel; a missing novel is NOT_FOUND", async () => {
    replace(prisma.chapter, "groupBy", async () => []);
    replace(prisma.novel, "findUnique", async () => dbNovel());
    assert.equal((await novelService.get(editor, "n1")).id, "n1");

    restoreAll();
    replace(prisma.novel, "findUnique", async () => null);
    await assert.rejects(novelService.get(editor, "zz"), { code: "NOT_FOUND" });
  });

  const stubAssign = (users) => {
    replace(prisma.novel, "findUnique", async () => dbNovel());
    replace(prisma.user, "findMany", async () => users);
    replace(prisma.novelAssignee, "deleteMany", async () => ({}));
    const createMany = replace(
      prisma.novelAssignee,
      "createMany",
      async () => ({}),
    );
    replace(prisma, "$transaction", async (ops) => Promise.all(ops));
    return createMany;
  };

  test("replaces the assignee list, de-duplicating repeated entries", async () => {
    const createMany = stubAssign([
      { id: "u1", role: "TRANSLATOR" },
      { id: "u2", role: "EDITOR" },
    ]);
    await novelService.setAssignees("n1", [
      { userId: "u1", role: "TRANSLATOR" },
      { userId: "u1", role: "TRANSLATOR" },
      { userId: "u2", role: "EDITOR" },
    ]);
    assert.deepEqual(createMany.mock.calls[0].arguments[0].data, [
      { novelId: "n1", userId: "u1", role: "TRANSLATOR" },
      { novelId: "n1", userId: "u2", role: "EDITOR" },
    ]);
  });

  test("an empty list clears all assignees", async () => {
    const createMany = stubAssign([]);
    await novelService.setAssignees("n1", []);
    assert.deepEqual(createMany.mock.calls[0].arguments[0].data, []);
  });

  test("unknown or locked users are rejected and nothing changes", async () => {
    const createMany = stubAssign([]);
    await assert.rejects(
      novelService.setAssignees("n1", [
        { userId: "ghost", role: "TRANSLATOR" },
      ]),
      {
        code: "VALIDATION_ERROR",
      },
    );
    assert.equal(createMany.mock.callCount(), 0);
  });

  test("an account cannot fill a slot that does not match its role", async () => {
    const createMany = stubAssign([{ id: "u1", role: "READER" }]);
    await assert.rejects(
      novelService.setAssignees("n1", [{ userId: "u1", role: "TRANSLATOR" }]),
      {
        code: "VALIDATION_ERROR",
      },
    );
    assert.equal(createMany.mock.callCount(), 0);
  });

  test("assigning on a missing novel is NOT_FOUND", async () => {
    replace(prisma.novel, "findUnique", async () => null);
    await assert.rejects(novelService.setAssignees("zz", []), {
      code: "NOT_FOUND",
    });
  });
});
