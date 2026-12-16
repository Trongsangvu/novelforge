import "../helpers/env.js";

import assert from "node:assert/strict";
import { afterEach, before, describe, test } from "node:test";

import { replace, restoreAll } from "../helpers/stub.js";

let publicService;
let prisma;

before(async () => {
  prisma = (await import("../../configs/prisma-client.js")).default;
  publicService = (await import("../../services/public.service.js")).default;
});

afterEach(restoreAll);

const dbNovel = (id, over = {}) => ({
  id,
  slug: `truyen-${id}`,
  title: `Truyện ${id}`,
  author: "A",
  status: "ONGOING",
  coverKey: null,
  updatedAt: new Date("2026-01-01T00:00:00Z"),
  genres: [{ genre: { name: "Kiếm hiệp", slug: "kiem-hiep" } }],
  _count: { chapters: 3 },
  ...over,
});

const PUBLISHED = { chapters: { some: { status: "PUBLISHED" } } };

describe("F-RD-02 list public novels", () => {
  test("only novels with a published chapter are listed", async () => {
    const findMany = replace(prisma.novel, "findMany", async () => []);
    await publicService.listNovels({ sort: "updated", limit: 10 });
    const { where } = findMany.mock.calls[0].arguments[0];
    assert.deepEqual(where.chapters, PUBLISHED.chapters);
  });

  test("filters by genre slug, status and search text", async () => {
    const findMany = replace(prisma.novel, "findMany", async () => []);
    await publicService.listNovels({
      genre: "kiem-hiep",
      status: "COMPLETED",
      q: "kiếm",
      sort: "updated",
      limit: 10,
    });
    const { where } = findMany.mock.calls[0].arguments[0];
    assert.equal(where.status, "COMPLETED");
    assert.deepEqual(where.genres, {
      some: { genre: { slug: "kiem-hiep" } },
    });
    assert.equal(where.OR.length, 3);
    assert.equal(where.OR[0].title.mode, "insensitive");
  });

  test("sort=updated orders by updatedAt, sort=popular by bookmarks", async () => {
    const findMany = replace(prisma.novel, "findMany", async () => []);
    await publicService.listNovels({ sort: "updated", limit: 5 });
    await publicService.listNovels({ sort: "popular", limit: 5 });
    assert.deepEqual(findMany.mock.calls[0].arguments[0].orderBy[0], {
      updatedAt: "desc",
    });
    assert.deepEqual(findMany.mock.calls[1].arguments[0].orderBy[0], {
      bookmarks: { _count: "desc" },
    });
  });

  test("items expose cover URL, flat genres and published chapter count only", async () => {
    replace(prisma.novel, "findMany", async () => [dbNovel("n1")]);
    const { items } = await publicService.listNovels({
      sort: "updated",
      limit: 5,
    });
    assert.equal(items[0].publishedChapters, 3);
    assert.deepEqual(items[0].genres, [
      { name: "Kiếm hiệp", slug: "kiem-hiep" },
    ]);
    assert.equal(items[0]._count, undefined);
    assert.equal(items[0].coverKey, undefined);
    assert.equal(items[0].originalTitle, undefined);
  });

  test("nextCursor is set only when more rows exist", async () => {
    replace(prisma.novel, "findMany", async () => [
      dbNovel("n1"),
      dbNovel("n2"),
      dbNovel("n3"),
    ]);
    const more = await publicService.listNovels({ sort: "updated", limit: 2 });
    assert.deepEqual(more.meta, { nextCursor: "n2", limit: 2 });

    replace(prisma.novel, "findMany", async () => [dbNovel("n1")]);
    const last = await publicService.listNovels({ sort: "updated", limit: 2 });
    assert.equal(last.meta.nextCursor, null);
  });
});

describe("F-RD-01 featured, rankings, genres, updates", () => {
  test("featured returns at most 10 visible novels, most bookmarked first", async () => {
    const findMany = replace(prisma.novel, "findMany", async () => [
      dbNovel("n1"),
    ]);
    const res = await publicService.featured();
    const args = findMany.mock.calls[0].arguments[0];
    assert.equal(args.take, 10);
    assert.deepEqual(args.where, PUBLISHED);
    assert.deepEqual(args.orderBy[0], { bookmarks: { _count: "desc" } });
    assert.equal(res.length, 1);
  });

  test("rankings counts readers within the period window", async () => {
    const groupBy = replace(prisma.readingProgress, "groupBy", async () => []);
    replace(prisma.novel, "findMany", async () => []);
    const before = Date.now();
    await publicService.rankings({ period: "week", limit: 10 });
    const { where, take } = groupBy.mock.calls[0].arguments[0];
    const days = (before - where.updatedAt.gte.getTime()) / 86_400_000;
    assert.ok(Math.abs(days - 7) < 0.01);
    assert.equal(take, 10);
  });

  test("rankings keep the reader order, number the ranks and skip hidden novels", async () => {
    replace(prisma.readingProgress, "groupBy", async () => [
      { novelId: "n2", _count: { _all: 9 } },
      { novelId: "hidden", _count: { _all: 5 } },
      { novelId: "n1", _count: { _all: 2 } },
    ]);
    replace(prisma.novel, "findMany", async () => [
      dbNovel("n1"),
      dbNovel("n2"),
    ]);
    const res = await publicService.rankings({ period: "day", limit: 10 });
    assert.deepEqual(
      res.map((r) => [r.rank, r.readers, r.novel.id]),
      [
        [1, 9, "n2"],
        [2, 2, "n1"],
      ],
    );
  });

  test("genres are listed by name", async () => {
    const findMany = replace(prisma.genre, "findMany", async () => []);
    await publicService.listGenres();
    assert.deepEqual(findMany.mock.calls[0].arguments[0].orderBy, {
      name: "asc",
    });
  });

  test("updates lists only published chapters, newest first", async () => {
    const findMany = replace(prisma.chapter, "findMany", async () => [
      {
        number: 5,
        title: "T",
        publishedAt: new Date(),
        novel: { slug: "s", title: "N", coverKey: null, updatedAt: new Date() },
      },
    ]);
    const res = await publicService.updates({ limit: 7 });
    const args = findMany.mock.calls[0].arguments[0];
    assert.equal(args.where.status, "PUBLISHED");
    assert.equal(args.take, 7);
    assert.deepEqual(args.orderBy[0], { publishedAt: "desc" });
    assert.deepEqual(Object.keys(res[0]), ["novel", "chapter"]);
    assert.equal(res[0].novel.coverUrl, null);
  });
});

describe("F-RD-02 novel detail and table of contents", () => {
  test("detail adds description plus first and latest published chapter", async () => {
    replace(prisma.novel, "findFirst", async () => ({
      ...dbNovel("n1"),
      originalTitle: "北方",
      description: "Mô tả",
    }));
    const find = replace(prisma.chapter, "findFirst", async ({ orderBy }) => ({
      number: orderBy.number === "asc" ? 1 : 40,
    }));
    const res = await publicService.getNovel("truyen-n1");
    assert.equal(res.description, "Mô tả");
    assert.equal(res.firstChapter.number, 1);
    assert.equal(res.latestChapter.number, 40);
    assert.equal(find.mock.calls[0].arguments[0].where.status, "PUBLISHED");
  });

  test("an unknown or unpublished novel is NOT_FOUND", async () => {
    const find = replace(prisma.novel, "findFirst", async () => null);
    await assert.rejects(publicService.getNovel("nope"), { code: "NOT_FOUND" });
    assert.deepEqual(find.mock.calls[0].arguments[0].where, {
      slug: "nope",
      ...PUBLISHED,
    });
    await assert.rejects(
      publicService.listChapters("nope", { from: 1, limit: 5 }),
      {
        code: "NOT_FOUND",
      },
    );
  });

  test("table of contents lists published chapters from `from` with nextFrom", async () => {
    replace(prisma.novel, "findFirst", async () => ({ id: "n1" }));
    const findMany = replace(prisma.chapter, "findMany", async () => [
      { number: 10 },
      { number: 11 },
      { number: 12 },
    ]);
    const res = await publicService.listChapters("s", { from: 10, limit: 2 });
    const { where } = findMany.mock.calls[0].arguments[0];
    assert.deepEqual(where, {
      novelId: "n1",
      status: "PUBLISHED",
      number: { gte: 10 },
    });
    assert.equal(res.items.length, 2);
    assert.deepEqual(res.meta, { nextFrom: 12, limit: 2 });
  });

  test("nextFrom is null on the last page", async () => {
    replace(prisma.novel, "findFirst", async () => ({ id: "n1" }));
    replace(prisma.chapter, "findMany", async () => [{ number: 1 }]);
    const res = await publicService.listChapters("s", { from: 1, limit: 2 });
    assert.equal(res.meta.nextFrom, null);
  });
});

describe("F-RD-03 read a chapter", () => {
  const novel = {
    id: "n1",
    slug: "s",
    title: "Truyện",
    assignees: [{ user: { displayName: "Bình" } }],
  };

  const chapter = (over = {}) => ({
    number: 212,
    title: "Tuyết rơi",
    publishedAt: new Date("2026-12-13T01:20:00Z"),
    translations: [
      { content: { type: "doc" }, translator: { displayName: "An" } },
    ],
    ...over,
  });

  // findFirst serves the target chapter and both neighbours.
  const stub = ({
    target = chapter(),
    prev = { number: 211 },
    next = { number: 213 },
  } = {}) => {
    replace(prisma.novel, "findFirst", async () => novel);
    return replace(prisma.chapter, "findFirst", async ({ where }) => {
      if (where.number?.lt) return prev;
      if (where.number?.gt) return next;
      return target;
    });
  };

  test("returns the translated content with translator, editor, prev and next", async () => {
    stub();
    const res = await publicService.getChapter("s", 212);
    assert.deepEqual(res.novel, { slug: "s", title: "Truyện" });
    assert.deepEqual(res.chapter.content, { type: "doc" });
    assert.equal(res.chapter.translator, "An");
    assert.equal(res.chapter.editor, "Bình");
    assert.equal(res.prev, 211);
    assert.equal(res.next, 213);
  });

  test("only a PUBLISHED chapter is queried, only its current translation", async () => {
    const find = stub();
    await publicService.getChapter("s", 212);
    const target = find.mock.calls.find(
      (c) => typeof c.arguments[0].where.number === "number",
    ).arguments[0];
    assert.equal(target.where.status, "PUBLISHED");
    assert.deepEqual(target.select.translations.where, { isCurrent: true });
  });

  test("a chapter that is not published (or missing) is NOT_FOUND", async () => {
    stub({ target: null });
    await assert.rejects(publicService.getChapter("s", 999), {
      code: "NOT_FOUND",
    });
  });

  test("a published chapter without a translation is NOT_FOUND", async () => {
    stub({ target: chapter({ translations: [] }) });
    await assert.rejects(publicService.getChapter("s", 212), {
      code: "NOT_FOUND",
    });
  });

  test("first and last chapters have null prev / next and null names when unassigned", async () => {
    replace(prisma.novel, "findFirst", async () => ({
      ...novel,
      assignees: [],
    }));
    replace(prisma.chapter, "findFirst", async ({ where }) =>
      where.number?.lt || where.number?.gt
        ? null
        : chapter({ translations: [{ content: {}, translator: null }] }),
    );
    const res = await publicService.getChapter("s", 1);
    assert.equal(res.prev, null);
    assert.equal(res.next, null);
    assert.equal(res.chapter.translator, null);
    assert.equal(res.chapter.editor, null);
  });
});
