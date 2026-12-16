import "../helpers/env.js";

import assert from "node:assert/strict";
import { afterEach, before, describe, test } from "node:test";

import { replace, restoreAll } from "../helpers/stub.js";

let readerService;
let prisma;

before(async () => {
  prisma = (await import("../../configs/prisma-client.js")).default;
  readerService = (await import("../../services/reader.service.js")).default;
});

afterEach(restoreAll);

const user = { id: "u1", role: "READER" };

const card = (id) => ({
  id,
  slug: `truyen-${id}`,
  title: `Truyện ${id}`,
  author: null,
  status: "ONGOING",
  coverKey: null,
  updatedAt: new Date(),
  genres: [],
  _count: { chapters: 2 },
});

describe("F-RD-05 bookmarks", () => {
  test("adding bookmarks a public novel for the caller", async () => {
    const find = replace(prisma.novel, "findFirst", async () => ({ id: "n1" }));
    const upsert = replace(prisma.bookmark, "upsert", async () => ({}));
    const res = await readerService.addBookmark(user, "n1");
    assert.deepEqual(res, { novelId: "n1", bookmarked: true });
    assert.deepEqual(upsert.mock.calls[0].arguments[0].where, {
      userId_novelId: { userId: "u1", novelId: "n1" },
    });
    assert.equal(
      find.mock.calls[0].arguments[0].where.chapters.some.status,
      "PUBLISHED",
    );
  });

  test("bookmarking an unknown or unpublished novel is NOT_FOUND", async () => {
    replace(prisma.novel, "findFirst", async () => null);
    const upsert = replace(prisma.bookmark, "upsert", async () => ({}));
    await assert.rejects(readerService.addBookmark(user, "nope"), {
      code: "NOT_FOUND",
    });
    assert.equal(upsert.mock.callCount(), 0);
  });

  test("removing deletes only the caller's bookmark and never fails", async () => {
    const del = replace(prisma.bookmark, "deleteMany", async () => ({
      count: 0,
    }));
    const res = await readerService.removeBookmark(user, "n1");
    assert.deepEqual(res, { novelId: "n1", bookmarked: false });
    assert.deepEqual(del.mock.calls[0].arguments[0].where, {
      userId: "u1",
      novelId: "n1",
    });
  });

  test("list is scoped to the caller, newest first, with novel cards", async () => {
    const findMany = replace(prisma.bookmark, "findMany", async () => [
      { novelId: "n1", createdAt: new Date(), novel: card("n1") },
    ]);
    const res = await readerService.listBookmarks(user, { limit: 5 });
    const args = findMany.mock.calls[0].arguments[0];
    assert.deepEqual(args.where, { userId: "u1" });
    assert.deepEqual(args.orderBy[0], { createdAt: "desc" });
    assert.equal(res.items[0].novel.publishedChapters, 2);
    assert.equal(res.items[0].novel._count, undefined);
  });

  test("nextCursor is the last novel id when more exist, and the cursor is passed on", async () => {
    const rows = ["n1", "n2", "n3"].map((id) => ({
      novelId: id,
      createdAt: new Date(),
      novel: card(id),
    }));
    const findMany = replace(prisma.bookmark, "findMany", async () => rows);
    const res = await readerService.listBookmarks(user, {
      limit: 2,
      cursor: "n0",
    });
    assert.deepEqual(res.meta, { nextCursor: "n2", limit: 2 });
    const args = findMany.mock.calls[0].arguments[0];
    assert.deepEqual(args.cursor, {
      userId_novelId: { userId: "u1", novelId: "n0" },
    });
    assert.equal(args.skip, 1);
  });
});

describe("F-RD-04 save reading position", () => {
  const stub = ({ chapter = { id: "c1" } } = {}) => ({
    find: replace(prisma.chapter, "findFirst", async () => chapter),
    upsert: replace(prisma.readingProgress, "upsert", async ({ create }) => ({
      ...create,
      updatedAt: new Date(),
    })),
  });

  test("saves chapter and position for the caller and novel", async () => {
    const db = stub();
    const res = await readerService.saveProgress(user, {
      novelId: "n1",
      chapterId: "c1",
      position: 0.42,
    });
    const args = db.upsert.mock.calls[0].arguments[0];
    assert.deepEqual(args.where, {
      userId_novelId: { userId: "u1", novelId: "n1" },
    });
    assert.deepEqual(args.update, { chapterId: "c1", position: 0.42 });
    assert.equal(res.position, 0.42);
  });

  test("the chapter must be a PUBLISHED chapter of that novel", async () => {
    const db = stub();
    await readerService.saveProgress(user, {
      novelId: "n1",
      chapterId: "c1",
      position: 0,
    });
    assert.deepEqual(db.find.mock.calls[0].arguments[0].where, {
      id: "c1",
      novelId: "n1",
      status: "PUBLISHED",
    });
  });

  test("an unpublished chapter or one from another novel is NOT_FOUND and nothing is saved", async () => {
    const db = stub({ chapter: null });
    await assert.rejects(
      readerService.saveProgress(user, {
        novelId: "n1",
        chapterId: "x",
        position: 0.1,
      }),
      { code: "NOT_FOUND" },
    );
    assert.equal(db.upsert.mock.callCount(), 0);
  });

  test("history returns the saved chapter and position to resume, newest first", async () => {
    const findMany = replace(prisma.readingProgress, "findMany", async () => [
      {
        novelId: "n1",
        position: 0.42,
        updatedAt: new Date("2026-12-01T00:00:00Z"),
        novel: card("n1"),
        chapter: { id: "c1", number: 7, title: "Bảy" },
      },
    ]);
    const res = await readerService.listHistory(user, { limit: 5 });
    const args = findMany.mock.calls[0].arguments[0];
    assert.deepEqual(args.where, { userId: "u1" });
    assert.deepEqual(args.orderBy[0], { updatedAt: "desc" });
    assert.deepEqual(res.items[0].chapter, {
      id: "c1",
      number: 7,
      title: "Bảy",
    });
    assert.equal(res.items[0].position, 0.42);
    assert.equal(res.items[0].novel.slug, "truyen-n1");
    assert.equal(res.meta.nextCursor, null);
  });
});
