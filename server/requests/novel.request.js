import { z } from "zod";

import { aiProviderKeys, novelStatuses, pagination } from "../configs/enums.js";

const empty = z.object({}).optional();
const id = z.string().min(1).max(40);
const idParams = z.object({ id });

const text = (max) => z.string().trim().min(1).max(max);
const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null)
    .nullable();

const genreIds = z.array(id).max(20);

const novelFields = {
  originalTitle: text(300),
  title: text(300),
  author: optionalText(200),
  description: optionalText(5000),
  genreIds,
  status: z.enum(novelStatuses),
  defaultProvider: z.enum(aiProviderKeys).nullable(),
  style: optionalText(100),
  autoTranslate: z.boolean(),
};

export const listNovelsRequest = z.object({
  body: empty,
  params: empty,
  query: z.object({
    status: z.enum(novelStatuses).optional(),
    genreId: id.optional(),
    assignee: z.literal("me").optional(),
    q: z.string().trim().min(1).max(200).optional(),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(pagination.maxLimit)
      .default(pagination.defaultLimit),
    cursor: id.optional(),
  }),
});

export const createNovelRequest = z.object({
  body: z.object({
    originalTitle: novelFields.originalTitle,
    title: novelFields.title,
    author: novelFields.author.optional(),
    description: novelFields.description.optional(),
    genreIds: genreIds.default([]),
    status: novelFields.status.default("ONGOING"),
    defaultProvider: novelFields.defaultProvider.optional(),
    style: novelFields.style.optional(),
    autoTranslate: novelFields.autoTranslate.default(false),
  }),
  query: empty,
  params: empty,
});

export const novelIdRequest = z.object({
  body: empty,
  query: empty,
  params: idParams,
});

export const updateNovelRequest = z.object({
  body: z
    .object(
      Object.fromEntries(
        Object.entries(novelFields).map(([key, schema]) => [
          key,
          schema.optional(),
        ]),
      ),
    )
    .refine((body) => Object.keys(body).length > 0, "Cần ít nhất một trường"),
  query: empty,
  params: idParams,
});

export const setAssigneesRequest = z.object({
  body: z.object({
    assignees: z
      .array(
        z.object({
          userId: id,
          role: z.enum(["TRANSLATOR", "EDITOR"]),
        }),
      )
      .max(50),
  }),
  query: empty,
  params: idParams,
});
