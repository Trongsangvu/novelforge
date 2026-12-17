import sharp from "sharp";

import { roles } from "../configs/enums.js";
import prisma from "../configs/prisma-client.js";
import storage from "../integrations/storage/r2.storage.js";
import { AppError } from "../utils/app-error.js";
import { logError } from "../utils/log.util.js";
import { pickFreeSlug, slugify } from "../utils/slug.util.js";

// Model delegates, named once so queries below read shorter.
const novels = prisma.novel;
const novelAssignees = prisma.novelAssignee;
const chapters = prisma.chapter;
const genres = prisma.genre;
const users = prisma.user;

const COVER_FORMATS = ["jpeg", "png", "webp", "gif"];
const COVER_MAX_PIXELS = 40_000_000;
const COVER_BOUNDS = { width: 1200, height: 1800 };
const MAX_SLUG_ATTEMPTS = 5;

const RESERVED_SLUGS = ["featured", "rankings", "manage"];

// Chapter statuses that already have a translation (RAW / TRANSLATING do not).
const TRANSLATED = ["MACHINE_TRANSLATED", "EDITING", "REVIEW", "PUBLISHED"];

// True for Editor and Admin accounts, who can manage every novel.
const isEditor = (actor) => {
  return actor.role === roles.admin || actor.role === roles.editor;
};

const detailInclude = {
  genres: {
    select: {
      genre: {
        select: { id: true, name: true, slug: true },
      },
    },
  },
  assignees: {
    select: {
      role: true,
      user: {
        select: { id: true, displayName: true, email: true },
      },
    },
  },
};

// Shapes a DB novel for the API: hides coverKey, adds coverUrl, flattens genres and assignees.
const present = ({ coverKey, genres, assignees, ...novel }) => ({
  ...novel,
  coverUrl: storage.publicObjectUrl(coverKey, novel.updatedAt),
  ...(genres && { genres: genres.map((g) => g.genre) }),
  ...(assignees && {
    assignees: assignees.map((a) => ({ role: a.role, ...a.user })),
  }),
});

// Turns per-status chapter counts into total / translated / published progress.
const summarize = (counts) => {
  const byStatus = Object.fromEntries(counts.map((c) => [c.status, c.count]));
  const total = counts.reduce((sum, c) => sum + c.count, 0);
  const translated = TRANSLATED.reduce((sum, s) => sum + (byStatus[s] ?? 0), 0);

  return {
    totalChapters: total,
    translatedChapters: translated,
    publishedChapters: byStatus.PUBLISHED ?? 0,
    byStatus,
  };
};

// Counts chapters per status for each given novel id in a single query.
const chapterCounts = async (novelIds) => {
  const rows = await chapters.groupBy({
    by: ["novelId", "status"],
    where: { novelId: { in: novelIds } },
    _count: { _all: true },
  });

  const byNovel = new Map(novelIds.map((id) => [id, []]));

  for (const row of rows) {
    byNovel.get(row.novelId).push({
      status: row.status,
      count: row._count._all,
    });
  }

  return byNovel;
};

// Loads a novel and throws NOT_FOUND, or FORBIDDEN when a translator is not assigned to it.
const requireAccess = async (actor, id) => {
  const novel = await novels.findUnique({
    where: { id },
    include: detailInclude,
  });

  if (!novel) throw new AppError("NOT_FOUND");

  const isAssigned = novel.assignees.some((item) => item.user.id === actor.id);

  if (!isEditor(actor) && !isAssigned) {
    throw new AppError("FORBIDDEN");
  }

  return novel;
};

// Dedupes genre ids and throws VALIDATION_ERROR if any of them does not exist.
const requireGenres = async (genreIds) => {
  const uniqueIds = [...new Set(genreIds)];

  if (!uniqueIds.length) return uniqueIds;

  const count = await genres.count({
    where: { id: { in: uniqueIds } },
  });

  if (count !== uniqueIds.length) {
    throw new AppError("VALIDATION_ERROR", [
      { path: "genreIds", message: "Có thể loại không tồn tại" },
    ]);
  }

  return uniqueIds;
};

// Lists novels with filters, cursor pagination and chapter progress; translators only see assigned novels.
const list = async (actor, { status, genreId, assignee, q, limit, cursor }) => {
  const mine = assignee === "me" || !isEditor(actor);

  const where = {
    ...(status && { status }),
    ...(genreId && { genres: { some: { genreId } } }),
    ...(mine && { assignees: { some: { userId: actor.id } } }),
    ...(q && {
      OR: [
        { originalTitle: { contains: q, mode: "insensitive" } },
        { title: { contains: q, mode: "insensitive" } },
      ],
    }),
  };

  const rows = await novels.findMany({
    where,
    include: detailInclude,
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursor && { cursor: { id: cursor }, skip: 1 }),
  });

  const page = rows.slice(0, limit);
  const counts = await chapterCounts(page.map((n) => n.id));

  const items = page.map((novel) => {
    return {
      ...present(novel),
      progress: summarize(counts.get(novel.id)),
    };
  });

  return {
    items,
    meta: {
      nextCursor: rows.length > limit ? page[page.length - 1].id : null,
      limit,
    },
  };
};

// Creates a novel with a unique slug generated from its translated title.
const create = async (_actor, input) => {
  const { genreIds, ...fields } = input;
  const ids = await requireGenres(genreIds);
  const base = slugify(fields.title);

  for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt += 1) {
    const rows = await novels.findMany({
      where: { slug: { startsWith: base } },
      select: { slug: true },
    });

    const slug = pickFreeSlug(
      base,
      new Set([...RESERVED_SLUGS, ...rows.map((r) => r.slug)]),
    );

    try {
      const novel = await novels.create({
        data: {
          ...fields,
          slug,
          genres: { create: ids.map((genreId) => ({ genreId })) },
        },
        include: detailInclude,
      });

      return present(novel);
    } catch (err) {
      // Another request took the slug between the lookup and the insert: pick again.
      if (err.code !== "P2002") throw err;
    }
  }
  throw new AppError("CONFLICT");
};

// Returns one novel with its progress, if the actor may access it.
const get = async (actor, id) => {
  const novel = await requireAccess(actor, id);
  const counts = await chapterCounts([id]);

  return {
    ...present(novel),
    progress: summarize(counts.get(id)),
  };
};

// Updates novel info and translation config, replacing genres when genreIds is given.
const update = async (id, input) => {
  const { genreIds, ...fields } = input;
  const exists = await novels.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!exists) throw new AppError("NOT_FOUND");

  const ids = genreIds && (await requireGenres(genreIds));

  const novel = await novels.update({
    where: { id },
    data: {
      ...fields,
      ...(ids && {
        genres: { deleteMany: {}, create: ids.map((genreId) => ({ genreId })) },
      }),
    },
    include: detailInclude,
  });

  return present(novel);
};

// Deletes a novel (children cascade in the DB) and its cover on R2, best effort.
const remove = async (id) => {
  const novel = await novels.findUnique({
    where: { id },
    select: { coverKey: true },
  });

  if (!novel) throw new AppError("NOT_FOUND");

  await novels.delete({ where: { id } });

  if (novel.coverKey && storage.isConfigured()) {
    try {
      await storage.deleteObject(novel.coverKey);
    } catch (err) {
      // The novel is already gone; an orphaned cover is harmless.
      logError(err);
    }
  }
};

// Validates the image, converts it to WebP, uploads it to R2 and saves the cover key.
const setCover = async (id, file) => {
  if (!file) {
    throw new AppError("VALIDATION_ERROR", [
      { path: "file", message: "Cần gửi ảnh trong field file" },
    ]);
  }

  const exists = await novels.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!exists) {
    throw new AppError("NOT_FOUND");
  }

  if (!storage.isConfigured()) {
    throw new AppError("STORAGE_NOT_CONFIGURED");
  }

  let webp;
  try {
    const image = sharp(file.buffer, {
      limitInputPixels: COVER_MAX_PIXELS,
    });

    const { format } = await image.metadata();

    if (!COVER_FORMATS.includes(format)) {
      throw new Error("Unsupported image format");
    }

    webp = await image
      .rotate()
      .resize({ ...COVER_BOUNDS, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new AppError("VALIDATION_ERROR", [
      {
        path: "file",
        message: "Ảnh không hợp lệ (chỉ nhận JPEG, PNG, WebP, GIF)",
      },
    ]);
  }

  const coverKey = `covers/${id}.webp`;
  await storage.putObject(coverKey, webp, "image/webp");

  const novel = await novels.update({
    where: { id },
    data: { coverKey },
    include: detailInclude,
  });

  return present(novel);
};

// Replaces the whole assignee list; each user must have the account role matching the slot.
const setAssignees = async (id, assignees) => {
  const exists = await novels.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!exists) throw new AppError("NOT_FOUND");

  const uniqueAssignees = [
    ...new Map(
      assignees.map((item) => [`${item.userId}:${item.role}`, item]),
    ).values(),
  ];

  const accounts = await users.findMany({
    where: {
      id: { in: uniqueAssignees.map((a) => a.userId) },
      status: "ACTIVE",
    },
    select: { id: true, role: true },
  });

  const roleOf = new Map(accounts.map((u) => [u.id, u.role]));

  const details = uniqueAssignees.flatMap((a, index) => {
    const accountRole = roleOf.get(a.userId);

    if (!accountRole) {
      return [
        {
          path: `assignees.${index}.userId`,
          message: "Người dùng không tồn tại hoặc đã bị khóa",
        },
      ];
    }

    if (accountRole !== a.role) {
      return [
        {
          path: `assignees.${index}.role`,
          message: `Tài khoản có vai trò ${accountRole}, không thể gán là ${a.role}`,
        },
      ];
    }

    return [];
  });

  if (details.length) {
    throw new AppError("VALIDATION_ERROR", details);
  }

  await prisma.$transaction([
    novelAssignees.deleteMany({ where: { novelId: id } }),

    novelAssignees.createMany({
      data: uniqueAssignees.map((a) => ({
        novelId: id,
        userId: a.userId,
        role: a.role,
      })),
    }),
  ]);

  const novel = await novels.findUnique({
    where: { id },
    include: detailInclude,
  });

  return present(novel);
};

export default {
  list,
  create,
  get,
  update,
  remove,
  setCover,
  setAssignees,
  requireAccess,
};
