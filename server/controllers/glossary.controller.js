import { Http } from "../configs/response.js";
import glossaryService from "../services/glossary.service.js";

const list = async (req, res) => {
  const { novelId, ...filters } = req.validatedQuery;
  const terms = await glossaryService.list(req.user, novelId, filters);

  return Http.ok(res, terms);
};

const create = async (req, res) => {
  const { novelId, ...input } = req.validatedBody;
  const term = await glossaryService.create(req.user, novelId, input);

  return Http.ok(res, term, 201);
};

const update = async (req, res) => {
  const term = await glossaryService.update(
    req.user,
    req.validatedParams.termId,
    req.validatedBody,
  );

  return Http.ok(res, term);
};

const remove = async (req, res) => {
  const result = await glossaryService.remove(
    req.user,
    req.validatedParams.termId,
  );

  return Http.ok(res, result);
};

export default { list, create, update, remove };
