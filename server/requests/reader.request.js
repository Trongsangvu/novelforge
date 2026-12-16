import { z } from "zod";

import { pagination } from "../configs/enums.js";

const empty = z.object({}).optional();
const id = z.string().min(1).max(40);

const pageQuery = z.object({
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(pagination.maxLimit)
    .default(pagination.defaultLimit),
  cursor: id.optional(),
});

export const pageRequest = z.object({
  body: empty,
  params: empty,
  query: pageQuery,
});

export const novelIdRequest = z.object({
  body: empty,
  query: empty,
  params: z.object({ novelId: id }),
});

export const saveProgressRequest = z.object({
  body: z.object({
    novelId: id,
    chapterId: id,
    position: z.number().min(0).max(1),
  }),
  query: empty,
  params: empty,
});
