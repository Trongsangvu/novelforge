import prisma from "../configs/prisma-client.js";
import { AppError } from "../utils/app-error.js";
import novelService from "./novel.service.js";

// Model delegates, named once so queries below read shorter.
const chapterDb = prisma.chapter;
const translationDb = prisma.translation;

const summarySelect = {
  id: true,
  novelId: true,
  number: true,
  originalTitle: true,
  title: true,
  status: true,
  publishedAt: true,
  updatedAt: true,
};

// Loads a chapter and checks the actor may access its novel (NOT_FOUND / FORBIDDEN).
const requireChapter = async (actor, id) => {
  const chapter = await chapterDb.findUnique({
    where: { id },
    select: {
      id: true,
      novelId: true,
      status: true,
      publishedAt: true,
    },
  });

  if (!chapter) throw new AppError("NOT_FOUND");

  await novelService.requireAccess(actor, chapter.novelId);

  return chapter;
};

// Moves a chapter between statuses; the status in `where` guards against concurrent changes.
const transition = async (id, from, data) => {
  const { count } = await chapterDb.updateMany({
    where: { id, status: from },
    data,
  });

  if (!count) throw new AppError("CONFLICT");

  return chapterDb.findUnique({ where: { id }, select: summarySelect });
};

// Lists chapters of a novel in any status, ordered by number, starting at `from`.
const list = async (actor, novelId, { status, from, limit }) => {
  await novelService.requireAccess(actor, novelId);

  const rows = await chapterDb.findMany({
    where: {
      novelId,
      number: { gte: from },
      ...(status && { status }),
    },
    select: summarySelect,
    orderBy: { number: "asc" },
    take: limit + 1,
  });

  const items = rows.slice(0, limit);

  return {
    items,
    meta: {
      nextFrom: rows.length > limit ? rows[limit].number : null,
      limit,
    },
  };
};

// Returns a chapter with its cleaned original text and current translation, if any.
const get = async (actor, id) => {
  await requireChapter(actor, id);

  const { content, translations, ...chapter } = await chapterDb.findUnique(
    {
      where: { id },
      select: {
        ...summarySelect,
        sourceUrl: true,
        createdAt: true,
        content: {
          select: {
            cleanText: true,
            hash: true,
            charCount: true,
            crawledAt: true,
          },
        },
        translations: { where: { isCurrent: true }, take: 1 },
      },
    },
  );

  return { ...chapter, content, translation: translations[0] ?? null };
};

// Edits the translated title only; status and content are untouched.
const update = async (actor, id, { title }) => {
  await requireChapter(actor, id);

  return chapterDb.update({
    where: { id },
    data: { title },
    select: summarySelect,
  });
};

// Translator hands a chapter in for review: EDITING -> REVIEW.
const submit = async (actor, id) => {
  await requireChapter(actor, id);

  return transition(id, "EDITING", { status: "REVIEW" });
};

// Editor decides on a REVIEW chapter: approve -> PUBLISHED, reject -> EDITING with a note.
const review = async (actor, id, { action, note }) => {
  const chapter = await requireChapter(actor, id);

  if (action === "approve") {
    return transition(id, "REVIEW", {
      status: "PUBLISHED",
      publishedAt: chapter.publishedAt ?? new Date(),
    });
  }

  const result = await transition(id, "REVIEW", { status: "EDITING" });

  await translationDb.updateMany({
    where: { chapterId: id, isCurrent: true },
    data: { note },
  });

  return result;
};

export default {
  list,
  get,
  update,
  submit,
  review,
};
