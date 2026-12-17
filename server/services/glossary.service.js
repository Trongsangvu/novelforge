import prisma from "../configs/prisma-client.js";
import { AppError } from "../utils/app-error.js";
import novelService from "./novel.service.js";

// Model delegates, named once so queries below read shorter.
const glossaryTerms = prisma.glossaryTerm;

const duplicateSource = () =>
  new AppError("CONFLICT", [
    {
      path: "source",
      message: "Thuật ngữ gốc đã có trong glossary của truyện",
    },
  ]);

// Loads a term and checks the actor may access its novel (NOT_FOUND / FORBIDDEN).
const requireTerm = async (actor, termId) => {
  const term = await glossaryTerms.findUnique({ where: { id: termId } });

  if (!term) throw new AppError("NOT_FOUND");

  await novelService.requireAccess(actor, term.novelId);

  return term;
};

// Runs a write and maps the unique (novelId, source) violation to CONFLICT.
const writeTerm = async (write) => {
  try {
    return await write();
  } catch (err) {
    if (err.code === "P2002") throw duplicateSource();

    throw err;
  }
};

// Lists the terms of a novel, optionally by category, approval state or text in source/target.
const list = async (actor, novelId, { category, approved, q }) => {
  await novelService.requireAccess(actor, novelId);

  return glossaryTerms.findMany({
    where: {
      novelId,
      ...(category && { category }),
      ...(approved !== undefined && { approved }),
      ...(q && {
        OR: [
          { source: { contains: q, mode: "insensitive" } },
          { target: { contains: q, mode: "insensitive" } },
        ],
      }),
    },
    orderBy: [{ category: "asc" }, { source: "asc" }],
  });
};

// Adds an approved term; the source text must be unique within the novel.
const create = async (actor, novelId, input) => {
  await novelService.requireAccess(actor, novelId);

  return writeTerm(() => glossaryTerms.create({ data: { ...input, novelId } }));
};

// Edits a term, or approves an AI suggestion with `approved: true`.
const update = async (actor, termId, input) => {
  await requireTerm(actor, termId);

  return writeTerm(() =>
    glossaryTerms.update({ where: { id: termId }, data: input }),
  );
};

// Deletes a term (also how a suggestion is rejected).
const remove = async (actor, termId) => {
  await requireTerm(actor, termId);
  await glossaryTerms.delete({ where: { id: termId } });

  return { deleted: true };
};

export default { list, create, update, remove };
