import { z } from "zod";

import { chapterStatuses, pagination } from "../configs/enums.js";

const empty = z.object({}).optional();
const id = z.string().min(1).max(40);
const idParams = z.object({ id });

export const listChaptersRequest = z.object({
  body: empty,
  params: idParams,
  query: z.object({
    status: z.enum(chapterStatuses).optional(),
    from: z.coerce.number().int().min(1).default(1),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(pagination.maxLimit)
      .default(pagination.defaultLimit),
  }),
});

export const chapterIdRequest = z.object({
  body: empty,
  query: empty,
  params: idParams,
});

export const updateChapterRequest = z.object({
  body: z.object({ title: z.string().trim().min(1).max(300) }),
  query: empty,
  params: idParams,
});

export const reviewChapterRequest = z.object({
  body: z.discriminatedUnion("action", [
    z.object({ action: z.literal("approve") }),
    z.object({
      action: z.literal("reject"),
      note: z.string().trim().min(1).max(2000),
    }),
  ]),
  query: empty,
  params: idParams,
});
