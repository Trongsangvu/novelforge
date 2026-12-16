import { z } from "zod";

import {
  novelStatuses,
  pagination,
  publicSorts,
  rankingPeriods,
} from "../configs/enums.js";

const empty = z.object({}).optional();
const slug = z.string().min(1).max(100);
const limit = (max, fallback) =>
  z.coerce.number().int().min(1).max(max).default(fallback);

export const listNovelsRequest = z.object({
  body: empty,
  params: empty,
  query: z.object({
    genre: slug.optional(),
    status: z.enum(novelStatuses).optional(),
    sort: z.enum(publicSorts).default("updated"),
    q: z.string().trim().min(1).max(200).optional(),
    limit: limit(pagination.maxLimit, pagination.defaultLimit),
    cursor: z.string().min(1).max(40).optional(),
  }),
});

export const rankingsRequest = z.object({
  body: empty,
  params: empty,
  query: z.object({
    period: z.enum(Object.keys(rankingPeriods)).default("week"),
    limit: limit(50, 10),
  }),
});

export const novelSlugRequest = z.object({
  body: empty,
  query: empty,
  params: z.object({ slug }),
});

export const listPublicChaptersRequest = z.object({
  body: empty,
  params: z.object({ slug }),
  query: z.object({
    from: z.coerce.number().int().min(1).default(1),
    limit: limit(pagination.maxLimit, pagination.defaultLimit),
  }),
});

export const publicChapterRequest = z.object({
  body: empty,
  query: empty,
  params: z.object({
    slug,
    number: z.coerce.number().int().min(1).max(1_000_000),
  }),
});

export const updatesRequest = z.object({
  body: empty,
  params: empty,
  query: z.object({
    limit: limit(pagination.maxLimit, pagination.defaultLimit),
  }),
});

export const noInputRequest = z.object({
  body: empty,
  params: empty,
  query: empty,
});
