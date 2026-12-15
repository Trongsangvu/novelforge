import { Http } from "../configs/response.js";
import novelService from "../services/novel.service.js";

const list = async (req, res) => {
  const { items, meta } = await novelService.list(req.user, req.validatedQuery);

  return Http.list(res, items, meta);
};

const create = async (req, res) => {
  const novel = await novelService.create(req.user, req.validatedBody);

  return Http.ok(res, novel, 201);
};

const get = async (req, res) => {
  const novel = await novelService.get(req.user, req.validatedParams.id);

  return Http.ok(res, novel);
};

const update = async (req, res) => {
  const novel = await novelService.update(
    req.validatedParams.id,
    req.validatedBody,
  );

  return Http.ok(res, novel);
};

const remove = async (req, res) => {
  await novelService.remove(req.validatedParams.id);

  return Http.ok(res, { deleted: true });
};

const setCover = async (req, res) => {
  const novel = await novelService.setCover(req.validatedParams.id, req.file);

  return Http.ok(res, novel);
};

const setAssignees = async (req, res) => {
  const novel = await novelService.setAssignees(
    req.validatedParams.id,
    req.validatedBody.assignees,
  );

  return Http.ok(res, novel);
};

export default {
  list,
  create,
  get,
  update,
  remove,
  setCover,
  setAssignees,
};
