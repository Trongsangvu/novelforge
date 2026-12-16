import { rankingPeriods } from "../configs/enums.js";
import prisma from "../configs/prisma-client.js";
import storage from "../integrations/storage/r2.storage.js";
import { AppError } from "../utils/app-error.js";

// Model delegates, named once so queries below read shorter.
const novels = prisma.novel;
const chapters = prisma.chapter;
const genres = prisma.genre;
const readingProgresses = prisma.readingProgress;

const DAY_MS = 24 * 60 * 60 * 1000;
const FEATURED_COUNT = 10;

// A novel is public once at least one of its chapters is published.
const visible = { chapters: { some: { status: "PUBLISHED" } } };

const publishedOnly = { status: "PUBLISHED" };

const cardSelect = {
  id: true,
  slug: true,
  title: true,
  author: true,
  status: true,
  coverKey: true,
  updatedAt: true,
  genres: { select: { genre: { select: { name: true, slug: true } } } },
  _count: { select: { chapters: { where: publishedOnly } } },
};

// Shapes a DB novel for readers: cover URL, flat genres, published chapter count.
const presentCard = ({ coverKey, genres: links, _count, ...novel }) => ({
  ...novel,
  coverUrl: storage.publicObjectUrl(coverKey, novel.updatedAt),
  genres: links.map((link) => link.genre),
  publishedChapters: _count.chapters,
});

// Most bookmarked first; bookmarks are the popularity signal (there is no view counter).
const popularOrder = [{ bookmarks: { _count: "desc" } }, { id: "desc" }];

// Resolves a slug to a public novel, or throws NOT_FOUND.
const requireNovel = async (slug, select) => {
  const novel = await novels.findFirst({
    where: { slug, ...visible },
    select,
  });

  if (!novel) throw new AppError("NOT_FOUND");

  return novel;
};

// Lists public novels with filters, sorting and cursor pagination.
const listNovels = async ({ genre, status, sort, q, limit, cursor }) => {
  const rows = await novels.findMany({
    where: {
      ...visible,
      ...(status && { status }),
      ...(genre && { genres: { some: { genre: { slug: genre } } } }),
      ...(q && {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { originalTitle: { contains: q, mode: "insensitive" } },
          { author: { contains: q, mode: "insensitive" } },
        ],
      }),
    },
    select: cardSelect,
    orderBy:
      sort === "popular"
        ? popularOrder
        : [{ updatedAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursor && { cursor: { id: cursor }, skip: 1 }),
  });

  const page = rows.slice(0, limit);

  return {
    items: page.map(presentCard),
    meta: {
      nextCursor: rows.length > limit ? page[page.length - 1].id : null,
      limit,
    },
  };
};

// Novels for the home carousel: the most bookmarked public novels.
const featured = async () => {
  const rows = await novels.findMany({
    where: visible,
    select: cardSelect,
    orderBy: popularOrder,
    take: FEATURED_COUNT,
  });

  return rows.map(presentCard);
};

// Ranking by distinct readers whose reading position changed within the period.
const rankings = async ({ period, limit }) => {
  const since = new Date(Date.now() - rankingPeriods[period] * DAY_MS);

  const groups = await readingProgresses.groupBy({
    by: ["novelId"],
    where: { updatedAt: { gte: since } },
    _count: { _all: true },
    orderBy: [{ _count: { novelId: "desc" } }, { novelId: "desc" }],
    take: limit,
  });

  const rows = await novels.findMany({
    where: { id: { in: groups.map((g) => g.novelId) }, ...visible },
    select: cardSelect,
  });

  const byId = new Map(rows.map((novel) => [novel.id, novel]));

  return groups
    .filter((group) => byId.has(group.novelId))
    .map((group, index) => ({
      rank: index + 1,
      readers: group._count._all,
      novel: presentCard(byId.get(group.novelId)),
    }));
};

// Novel detail with its first and latest published chapter (for "read from start" / "latest").
const getNovel = async (slug) => {
  const { originalTitle, description, ...card } = await requireNovel(slug, {
    ...cardSelect,
    originalTitle: true,
    description: true,
  });

  const chapterRef = { number: true, title: true, publishedAt: true };

  const [firstChapter, latestChapter] = await Promise.all([
    chapters.findFirst({
      where: { novelId: card.id, ...publishedOnly },
      orderBy: { number: "asc" },
      select: chapterRef,
    }),

    chapters.findFirst({
      where: { novelId: card.id, ...publishedOnly },
      orderBy: { number: "desc" },
      select: chapterRef,
    }),
  ]);

  return {
    ...presentCard(card),
    originalTitle,
    description,
    firstChapter,
    latestChapter,
  };
};

// Table of contents: published chapters only, ordered by number, from `from`.
const listChapters = async (slug, { from, limit }) => {
  const novel = await requireNovel(slug, { id: true });

  const rows = await chapters.findMany({
    where: { novelId: novel.id, ...publishedOnly, number: { gte: from } },
    select: { number: true, title: true, publishedAt: true },
    orderBy: { number: "asc" },
    take: limit + 1,
  });

  return {
    items: rows.slice(0, limit),
    meta: { nextFrom: rows.length > limit ? rows[limit].number : null, limit },
  };
};

// Reading page: current translation of a published chapter plus prev/next chapter numbers.
const getChapter = async (slug, number) => {
  const novel = await requireNovel(slug, {
    id: true,
    slug: true,
    title: true,
    assignees: {
      where: { role: "EDITOR" },
      take: 1,
      select: { user: { select: { displayName: true } } },
    },
  });

  const neighbour = (cmp, order) =>
    chapters.findFirst({
      where: { novelId: novel.id, ...publishedOnly, number: { [cmp]: number } },
      orderBy: { number: order },
      select: { number: true },
    });

  const [chapter, prev, next] = await Promise.all([
    chapters.findFirst({
      where: { novelId: novel.id, ...publishedOnly, number },
      select: {
        number: true,
        title: true,
        publishedAt: true,
        translations: {
          where: { isCurrent: true },
          take: 1,
          select: {
            content: true,
            translator: { select: { displayName: true } },
          },
        },
      },
    }),
    neighbour("lt", "desc"),
    neighbour("gt", "asc"),
  ]);

  const translation = chapter?.translations[0];

  if (!translation) throw new AppError("NOT_FOUND");

  return {
    novel: { slug: novel.slug, title: novel.title },
    chapter: {
      number: chapter.number,
      title: chapter.title,
      content: translation.content,
      publishedAt: chapter.publishedAt,
      translator: translation.translator?.displayName ?? null,
      editor: novel.assignees[0]?.user.displayName ?? null,
    },
    prev: prev?.number ?? null,
    next: next?.number ?? null,
  };
};

const listGenres = () =>
  genres.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, slug: true },
  });

// Most recently published chapters across all novels.
const updates = async ({ limit }) => {
  const rows = await chapters.findMany({
    where: { ...publishedOnly, publishedAt: { not: null } },
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    take: limit,
    select: {
      number: true,
      title: true,
      publishedAt: true,
      novel: {
        select: { slug: true, title: true, coverKey: true, updatedAt: true },
      },
    },
  });

  return rows.map(({ novel, ...chapter }) => ({
    novel: {
      slug: novel.slug,
      title: novel.title,
      coverUrl: storage.publicObjectUrl(novel.coverKey, novel.updatedAt),
    },
    chapter,
  }));
};

export { cardSelect, presentCard };

export default {
  listNovels,
  featured,
  rankings,
  getNovel,
  listChapters,
  getChapter,
  listGenres,
  updates,
};
