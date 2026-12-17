import "../helpers/env.js";

import assert from "node:assert/strict";
import { afterEach, before, describe, test } from "node:test";

import { replace, restoreAll } from "../helpers/stub.js";

let glossaryService;
let prisma;

before(async () => {
  prisma = (await import("../../configs/prisma-client.js")).default;
  glossaryService = (await import("../../services/glossary.service.js"))
    .default;
});

afterEach(restoreAll);

const editor = { id: "e1", role: "EDITOR" };
const translator = { id: "t1", role: "TRANSLATOR" };

const stubNovel = (assignees = ["t1"]) =>
  replace(prisma.novel, "findUnique", async () => ({
    id: "n1",
    coverKey: null,
    updatedAt: new Date(),
    genres: [],
    assignees: assignees.map((id) => ({ role: "TRANSLATOR", user: { id } })),
  }));

const term = (over = {}) => ({
  id: "g1",
  novelId: "n1",
  source: "凌风",
  target: "Lăng Phong",
  approved: true,
  ...over,
});

const uniqueViolation = () => Object.assign(new Error("dup"), { code: "P2002" });

describe("F-GL-01 list terms", () => {
  test("lists the terms of the novel with no filters", async () => {
    stubNovel();
    const findMany = replace(prisma.glossaryTerm, "findMany", async () => [
      term(),
    ]);
    const items = await glossaryService.list(editor, "n1", {});
    assert.equal(items.length, 1);
    assert.deepEqual(findMany.mock.calls[0].arguments[0].where, {
      novelId: "n1",
    });
  });

  test("filters by category, approval state and text", async () => {
    stubNovel();
    const findMany = replace(prisma.glossaryTerm, "findMany", async () => []);
    await glossaryService.list(editor, "n1", {
      category: "CHARACTER",
      approved: false,
      q: "linh",
    });
    const { where } = findMany.mock.calls[0].arguments[0];
    assert.equal(where.category, "CHARACTER");
    assert.equal(where.approved, false);
    assert.equal(where.OR.length, 2);
  });

  test("unknown novel is NOT_FOUND", async () => {
    replace(prisma.novel, "findUnique", async () => null);
    await assert.rejects(glossaryService.list(editor, "nx", {}), {
      code: "NOT_FOUND",
    });
  });

  test("a translator not assigned to the novel is FORBIDDEN", async () => {
    stubNovel([]);
    const findMany = replace(prisma.glossaryTerm, "findMany", async () => []);
    await assert.rejects(glossaryService.list(translator, "n1", {}), {
      code: "FORBIDDEN",
    });
    assert.equal(findMany.mock.callCount(), 0);
  });
});

describe("F-GL-01 create term", () => {
  test("creates the term for the novel", async () => {
    stubNovel();
    const create = replace(prisma.glossaryTerm, "create", async ({ data }) => ({
      id: "g1",
      ...data,
    }));
    const created = await glossaryService.create(translator, "n1", {
      source: "凌风",
      target: "Lăng Phong",
      category: "CHARACTER",
    });
    assert.equal(created.novelId, "n1");
    assert.equal(create.mock.calls[0].arguments[0].data.category, "CHARACTER");
  });

  test("a duplicate source in the same novel is CONFLICT", async () => {
    stubNovel();
    replace(prisma.glossaryTerm, "create", async () => {
      throw uniqueViolation();
    });
    await assert.rejects(
      glossaryService.create(editor, "n1", {
        source: "凌风",
        target: "X",
        category: "OTHER",
      }),
      (err) => err.code === "CONFLICT" && err.details[0].path === "source",
    );
  });

  test("an unassigned translator cannot create", async () => {
    stubNovel([]);
    const create = replace(prisma.glossaryTerm, "create", async () => term());
    await assert.rejects(
      glossaryService.create(translator, "n1", {
        source: "a",
        target: "b",
        category: "OTHER",
      }),
      { code: "FORBIDDEN" },
    );
    assert.equal(create.mock.callCount(), 0);
  });

  test("other errors are rethrown unchanged", async () => {
    stubNovel();
    const boom = new Error("db down");
    replace(prisma.glossaryTerm, "create", async () => {
      throw boom;
    });
    await assert.rejects(
      glossaryService.create(editor, "n1", {
        source: "a",
        target: "b",
        category: "OTHER",
      }),
      boom,
    );
  });
});

describe("F-GL-01 / F-GL-04 update term", () => {
  test("edits the term", async () => {
    stubNovel();
    replace(prisma.glossaryTerm, "findUnique", async () => term());
    const update = replace(prisma.glossaryTerm, "update", async ({ data }) => ({
      ...term(),
      ...data,
    }));
    const updated = await glossaryService.update(editor, "g1", {
      target: "Lăng Phong mới",
    });
    assert.equal(updated.target, "Lăng Phong mới");
    assert.deepEqual(update.mock.calls[0].arguments[0].where, { id: "g1" });
  });

  test("F-GL-04 approves an AI suggestion", async () => {
    stubNovel();
    replace(prisma.glossaryTerm, "findUnique", async () =>
      term({ approved: false }),
    );
    const update = replace(prisma.glossaryTerm, "update", async ({ data }) => ({
      ...term({ approved: false }),
      ...data,
    }));
    const updated = await glossaryService.update(translator, "g1", {
      approved: true,
    });
    assert.equal(updated.approved, true);
    assert.deepEqual(update.mock.calls[0].arguments[0].data, { approved: true });
  });

  test("renaming the source onto an existing one is CONFLICT", async () => {
    stubNovel();
    replace(prisma.glossaryTerm, "findUnique", async () => term());
    replace(prisma.glossaryTerm, "update", async () => {
      throw uniqueViolation();
    });
    await assert.rejects(
      glossaryService.update(editor, "g1", { source: "other" }),
      { code: "CONFLICT" },
    );
  });

  test("unknown term is NOT_FOUND", async () => {
    replace(prisma.glossaryTerm, "findUnique", async () => null);
    await assert.rejects(glossaryService.update(editor, "gx", { note: "x" }), {
      code: "NOT_FOUND",
    });
  });

  test("a translator not assigned to the novel is FORBIDDEN", async () => {
    stubNovel([]);
    replace(prisma.glossaryTerm, "findUnique", async () => term());
    const update = replace(prisma.glossaryTerm, "update", async () => term());
    await assert.rejects(
      glossaryService.update(translator, "g1", { approved: true }),
      { code: "FORBIDDEN" },
    );
    assert.equal(update.mock.callCount(), 0);
  });
});

describe("F-GL-01 / F-GL-04 delete term", () => {
  test("deletes the term", async () => {
    stubNovel();
    replace(prisma.glossaryTerm, "findUnique", async () => term());
    const del = replace(prisma.glossaryTerm, "delete", async () => term());
    assert.deepEqual(await glossaryService.remove(editor, "g1"), {
      deleted: true,
    });
    assert.deepEqual(del.mock.calls[0].arguments[0].where, { id: "g1" });
  });

  test("unknown term is NOT_FOUND", async () => {
    replace(prisma.glossaryTerm, "findUnique", async () => null);
    await assert.rejects(glossaryService.remove(editor, "gx"), {
      code: "NOT_FOUND",
    });
  });

  test("a translator not assigned to the novel is FORBIDDEN", async () => {
    stubNovel([]);
    replace(prisma.glossaryTerm, "findUnique", async () => term());
    const del = replace(prisma.glossaryTerm, "delete", async () => term());
    await assert.rejects(glossaryService.remove(translator, "g1"), {
      code: "FORBIDDEN",
    });
    assert.equal(del.mock.callCount(), 0);
  });
});
