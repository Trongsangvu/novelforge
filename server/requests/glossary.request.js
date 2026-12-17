import { z } from "zod";

import { termCategories } from "../configs/enums.js";

const empty = z.object({}).optional();
const id = z.string().min(1).max(40);

const text = (max) => z.string().trim().min(1).max(max);
const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)
    .nullable();

const termFields = {
  source: text(200),
  target: text(200),
  hanViet: optionalText(200),
  category: z.enum(termCategories),
  note: optionalText(1000),
};

export const listTermsRequest = z.object({
  body: empty,
  params: empty,
  query: z.object({
    novelId: id,
    category: z.enum(termCategories).optional(),
    approved: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    q: z.string().trim().min(1).max(200).optional(),
  }),
});

export const createTermRequest = z.object({
  body: z.object({
    novelId: id,
    ...termFields,
    hanViet: termFields.hanViet.optional(),
    category: termFields.category.default("OTHER"),
    note: termFields.note.optional(),
  }),
  query: empty,
  params: empty,
});

export const updateTermRequest = z.object({
  body: z
    .object({
      ...termFields,
      approved: z.boolean(),
    })
    .partial()
    .refine((body) => Object.keys(body).length > 0, {
      message: "Cần ít nhất một trường",
    }),
  query: empty,
  params: z.object({ termId: id }),
});

export const termIdRequest = z.object({
  body: empty,
  query: empty,
  params: z.object({ termId: id }),
});
