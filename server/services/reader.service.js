import prisma from "../configs/prisma-client.js";
import { AppError } from "../utils/app-error.js";
import { cardSelect, presentCard } from "./public.service.js";

// Model delegates, named once so queries below read shorter.
const bookmarks = prisma.bookmark;
const readingProgresses = prisma.readingProgress;
const novels = prisma.novel;
const chapters = prisma.chapter;

const visible = { chapters: { some: { status: "PUBLISHED" } } };

// Builds the { items, meta } page from `limit + 1` rows, using the novel id as cursor.
const toPage = (rows, limit, map) => {
  const page = rows.slice(0, limit);

  return {
    items: page.map(map),
    meta: {
      nextCursor: rows.length > limit ? page[page.length - 1].novelId : null,
      limit,
    },
  };
};

// Bookmarked novels of the user, most recently bookmarked first.
const listBookmarks = async (user, { limit, cursor }) => {
  const rows = await bookmarks.findMany({
    where: { userId: user.id },
    orderBy: [{ createdAt: "desc" }, { novelId: "desc" }],
    take: limit + 1,
    ...(cursor && {
      cursor: { userId_novelId: { userId: user.id, novelId: cursor } },
      skip: 1,
    }),
    select: {
      novelId: true,
      createdAt: true,
      novel: { select: cardSelect },
    },
  });

  return toPage(rows, limit, (row) => ({
    bookmarkedAt: row.createdAt,
    novel: presentCard(row.novel),
  }));
};

// Bookmarks a public novel; repeating the call changes nothing.
const addBookmark = async (user, novelId) => {
  const novel = await novels.findFirst({
    where: { id: novelId, ...visible },
    select: { id: true },
  });

  if (!novel) throw new AppError("NOT_FOUND");

  await bookmarks.upsert({
    where: { userId_novelId: { userId: user.id, novelId } },
    create: { userId: user.id, novelId },
    update: {},
  });

  return { novelId, bookmarked: true };
};

// Removes a bookmark; removing one that does not exist is not an error.
const removeBookmark = async (user, novelId) => {
  await bookmarks.deleteMany({ where: { userId: user.id, novelId } });

  return { novelId, bookmarked: false };
};

// Reading history, most recently read first, with the saved chapter and scroll position.
const listHistory = async (user, { limit, cursor }) => {
  const rows = await readingProgresses.findMany({
    where: { userId: user.id },
    orderBy: [{ updatedAt: "desc" }, { novelId: "desc" }],
    take: limit + 1,
    ...(cursor && {
      cursor: { userId_novelId: { userId: user.id, novelId: cursor } },
      skip: 1,
    }),
    select: {
      novelId: true,
      position: true,
      updatedAt: true,
      novel: { select: cardSelect },
      chapter: { select: { id: true, number: true, title: true } },
    },
  });

  return toPage(rows, limit, (row) => ({
    novel: presentCard(row.novel),
    chapter: row.chapter,
    position: row.position,
    readAt: row.updatedAt,
  }));
};

// Saves where the user stopped in a novel; the chapter must be a published chapter of it.
const saveProgress = async (user, { novelId, chapterId, position }) => {
  const chapter = await chapters.findFirst({
    where: { id: chapterId, novelId, status: "PUBLISHED" },
    select: { id: true },
  });

  if (!chapter) throw new AppError("NOT_FOUND");

  const progress = await readingProgresses.upsert({
    where: { userId_novelId: { userId: user.id, novelId } },
    create: { userId: user.id, novelId, chapterId, position },
    update: { chapterId, position },
    select: { novelId: true, chapterId: true, position: true, updatedAt: true },
  });

  return progress;
};

export default {
  listBookmarks,
  addBookmark,
  removeBookmark,
  listHistory,
  saveProgress,
};
