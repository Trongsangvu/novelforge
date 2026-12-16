import { z } from "zod";

import { pagination, roles, userStatuses } from "../configs/enums.js";

const empty = z.object({}).optional();
const id = z.string().min(1).max(40);

export const listUsersRequest = z.object({
  body: empty,
  params: empty,
  query: z.object({
    role: z.enum(Object.values(roles)).optional(),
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

export const updateUserRequest = z.object({
  body: z
    .object({
      role: z.enum(Object.values(roles)).optional(),
      status: z.enum(userStatuses).optional(),
    })
    .refine((body) => Object.keys(body).length > 0, "Cần ít nhất một trường"),
  query: empty,
  params: z.object({ id }),
});
