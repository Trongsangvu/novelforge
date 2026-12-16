import "../helpers/env.js";

import assert from "node:assert/strict";
import { afterEach, before, describe, test } from "node:test";

import { replace, restoreAll } from "../helpers/stub.js";

let chapterService;
let prisma;

before(async () => {
  prisma = (await import("../../configs/prisma-client.js")).default;
  chapterService = (await import("../../services/chapter.service.js")).default;
});

afterEach(restoreAll);

const editor = { id: "e1", role: "EDITOR" };
const translator = { id: "t1", role: "TRANSLATOR" };

const dbNovel = (assignees = []) => ({
  id: "n1",
  coverKey: null,
  updatedAt: new Date(),
  genres: [],
  assignees: assignees.map((id) => ({ role: "TRANSLATOR", user: { id } })),
});

const chapter = (over = {}) => ({
  id: "c1",
  novelId: "n1",
  number: 1,
  title: "Chương 1",
  status: "EDITING",
  publishedAt: null,
  ...over,
});

// Stubs the lookups shared by every chapter operation.
const stubAccess = ({ ch = chapter(), assignees = ["t1"] } = {}) => {
  replace(prisma.novel, "findUnique", async () => dbNovel(assignees));
  return replace(prisma.chapter, "findUnique", async () => ch);
};

describe("F-CH-01 list chapters", () => {
  const rows = (n) =>
    Array.from({ length: n }, (_, i) => chapter({ number: i + 1 }));

  test("returns chapters of any status ordered by number from `from`", async () => {
    stubAccess();
    const findMany = replace(prisma.chapter, "findMany", async () => rows(2));
    await chapterService.list(editor, "n1", { from: 5, limit: 10 });
    const args = findMany.mock.calls[0].arguments[0];
    assert.deepEqual(args.where, { novelId: "n1", number: { gte: 5 } });
    assert.deepEqual(args.orderBy, { number: "asc" });
  });

  test("filters by status", async () => {
    stubAccess();
    const findMany = replace(prisma.chapter, "findMany", async () => []);
    await chapterService.list(editor, "n1", {
      status: "REVIEW",
      from: 1,
      limit: 10,
    });
    assert.equal(findMany.mock.calls[0].arguments[0].where.status, "REVIEW");
  });

  test("nextFrom points at the first chapter of the next page", async () => {
    stubAccess();
    replace(prisma.chapter, "findMany", async () => rows(3));
    const res = await chapterService.list(editor, "n1", { from: 1, limit: 2 });
    assert.equal(res.items.length, 2);
    assert.deepEqual(res.meta, { nextFrom: 3, limit: 2 });
  });

  test("nextFrom is null on the last page", async () => {
    stubAccess();
    replace(prisma.chapter, "findMany", async () => rows(2));
    const res = await chapterService.list(editor, "n1", { from: 1, limit: 2 });
    assert.equal(res.meta.nextFrom, null);
  });

  test("a translator assigned to the novel can list", async () => {
    stubAccess();
    replace(prisma.chapter, "findMany", async () => []);
    const res = await chapterService.list(translator, "n1", {
      from: 1,
      limit: 5,
    });
    assert.deepEqual(res.items, []);
  });

  test("a translator not assigned is FORBIDDEN and nothing is read", async () => {
    stubAccess({ assignees: ["someone-else"] });
    const findMany = replace(prisma.chapter, "findMany", async () => []);
    await assert.rejects(
      chapterService.list(translator, "n1", { from: 1, limit: 5 }),
      { code: "FORBIDDEN" },
    );
    assert.equal(findMany.mock.callCount(), 0);
  });

  test("a missing novel is NOT_FOUND", async () => {
    replace(prisma.novel, "findUnique", async () => null);
    await assert.rejects(
      chapterService.list(editor, "nope", { from: 1, limit: 5 }),
      { code: "NOT_FOUND" },
    );
  });
});

describe("F-CH-02 chapter detail", () => {
  const full = {
    ...chapter(),
    sourceUrl: null,
    createdAt: new Date(),
    content: {
      cleanText: "原文",
      hash: "h",
      charCount: 2,
      crawledAt: new Date(),
    },
    translations: [{ id: "tr1", version: 2, isCurrent: true }],
  };

  test("returns original content and the current translation", async () => {
    stubAccess({ ch: full });
    const res = await chapterService.get(editor, "c1");
    assert.equal(res.content.cleanText, "原文");
    assert.equal(res.translation.version, 2);
    assert.equal(res.translations, undefined);
  });

  test("only the current translation is requested", async () => {
    const find = stubAccess({ ch: full });
    await chapterService.get(editor, "c1");
    const args = find.mock.calls.at(-1).arguments[0];
    assert.deepEqual(args.select.translations.where, { isCurrent: true });
    assert.equal(args.select.content.select.rawHtml, undefined);
  });

  test("translation is null before the chapter was translated", async () => {
    stubAccess({ ch: { ...full, content: null, translations: [] } });
    const res = await chapterService.get(editor, "c1");
    assert.equal(res.translation, null);
    assert.equal(res.content, null);
  });

  test("a translator not assigned is FORBIDDEN", async () => {
    stubAccess({ ch: full, assignees: [] });
    await assert.rejects(chapterService.get(translator, "c1"), {
      code: "FORBIDDEN",
    });
  });

  test("a missing chapter is NOT_FOUND", async () => {
    replace(prisma.chapter, "findUnique", async () => null);
    await assert.rejects(chapterService.get(editor, "nope"), {
      code: "NOT_FOUND",
    });
  });
});

describe("F-CH-03 edit chapter title", () => {
  test("updates only the title", async () => {
    stubAccess();
    const update = replace(prisma.chapter, "update", async () => chapter());
    await chapterService.update(translator, "c1", { title: "Mới" });
    assert.deepEqual(update.mock.calls[0].arguments[0].data, { title: "Mới" });
  });

  test("a translator not assigned is FORBIDDEN and nothing is written", async () => {
    stubAccess({ assignees: [] });
    const update = replace(prisma.chapter, "update", async () => chapter());
    await assert.rejects(
      chapterService.update(translator, "c1", { title: "Mới" }),
      { code: "FORBIDDEN" },
    );
    assert.equal(update.mock.callCount(), 0);
  });

  test("a missing chapter is NOT_FOUND", async () => {
    replace(prisma.chapter, "findUnique", async () => null);
    await assert.rejects(chapterService.update(editor, "x", { title: "a" }), {
      code: "NOT_FOUND",
    });
  });
});

describe("F-WF-01 submit for review", () => {
  test("EDITING moves to REVIEW", async () => {
    stubAccess();
    const updateMany = replace(prisma.chapter, "updateMany", async () => ({
      count: 1,
    }));
    await chapterService.submit(translator, "c1");
    assert.deepEqual(updateMany.mock.calls[0].arguments[0], {
      where: { id: "c1", status: "EDITING" },
      data: { status: "REVIEW" },
    });
  });

  test("any other status is CONFLICT", async () => {
    stubAccess({ ch: chapter({ status: "RAW" }) });
    replace(prisma.chapter, "updateMany", async () => ({ count: 0 }));
    await assert.rejects(chapterService.submit(translator, "c1"), {
      code: "CONFLICT",
    });
  });

  test("a translator not assigned is FORBIDDEN", async () => {
    stubAccess({ assignees: [] });
    const updateMany = replace(prisma.chapter, "updateMany", async () => ({
      count: 1,
    }));
    await assert.rejects(chapterService.submit(translator, "c1"), {
      code: "FORBIDDEN",
    });
    assert.equal(updateMany.mock.callCount(), 0);
  });
});

describe("F-WF-02 review", () => {
  const stubReview = ({
    ch = chapter({ status: "REVIEW" }),
    count = 1,
  } = {}) => {
    stubAccess({ ch });
    return {
      updateMany: replace(prisma.chapter, "updateMany", async () => ({
        count,
      })),
      note: replace(prisma.translation, "updateMany", async () => ({
        count: 1,
      })),
    };
  };

  test("approve moves REVIEW to PUBLISHED and sets publishedAt", async () => {
    const db = stubReview();
    await chapterService.review(editor, "c1", { action: "approve" });
    const args = db.updateMany.mock.calls[0].arguments[0];
    assert.deepEqual(args.where, { id: "c1", status: "REVIEW" });
    assert.equal(args.data.status, "PUBLISHED");
    assert.ok(args.data.publishedAt instanceof Date);
    assert.equal(db.note.mock.callCount(), 0);
  });

  test("approve keeps the original publishedAt of a republished chapter", async () => {
    const first = new Date("2026-01-01T00:00:00Z");
    const db = stubReview({
      ch: chapter({ status: "REVIEW", publishedAt: first }),
    });
    await chapterService.review(editor, "c1", { action: "approve" });
    assert.equal(
      db.updateMany.mock.calls[0].arguments[0].data.publishedAt,
      first,
    );
  });

  test("reject moves back to EDITING and saves the note on the current translation", async () => {
    const db = stubReview();
    await chapterService.review(editor, "c1", {
      action: "reject",
      note: "Sai xưng hô",
    });
    assert.equal(
      db.updateMany.mock.calls[0].arguments[0].data.status,
      "EDITING",
    );
    assert.deepEqual(db.note.mock.calls[0].arguments[0], {
      where: { chapterId: "c1", isCurrent: true },
      data: { note: "Sai xưng hô" },
    });
  });

  test("a chapter not in REVIEW is CONFLICT and no note is saved", async () => {
    const db = stubReview({ ch: chapter({ status: "EDITING" }), count: 0 });
    await assert.rejects(
      chapterService.review(editor, "c1", { action: "reject", note: "x" }),
      { code: "CONFLICT" },
    );
    assert.equal(db.note.mock.callCount(), 0);
  });

  test("a missing chapter is NOT_FOUND", async () => {
    replace(prisma.chapter, "findUnique", async () => null);
    await assert.rejects(
      chapterService.review(editor, "x", { action: "approve" }),
      { code: "NOT_FOUND" },
    );
  });
});
