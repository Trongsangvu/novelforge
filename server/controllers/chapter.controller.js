import { Http } from "../configs/response.js";
import chapterService from "../services/chapter.service.js";

const list = async (req, res) => {
  const { items, meta } = await chapterService.list(
    req.user,
    req.validatedParams.id,
    req.validatedQuery,
  );

  return Http.list(res, items, meta);
};

const get = async (req, res) => {
  const chapter = await chapterService.get(req.user, req.validatedParams.id);

  return Http.ok(res, chapter);
};

const update = async (req, res) => {
  const chapter = await chapterService.update(
    req.user,
    req.validatedParams.id,
    req.validatedBody,
  );

  return Http.ok(res, chapter);
};

const submit = async (req, res) => {
  const chapter = await chapterService.submit(req.user, req.validatedParams.id);

  return Http.ok(res, chapter);
};

const review = async (req, res) => {
  const chapter = await chapterService.review(
    req.user,
    req.validatedParams.id,
    req.validatedBody,
  );

  return Http.ok(res, chapter);
};

export default {
  list,
  get,
  update,
  submit,
  review,
};
