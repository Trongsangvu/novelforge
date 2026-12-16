import { Http } from "../configs/response.js";
import readerService from "../services/reader.service.js";

const listBookmarks = async (req, res) => {
  const { items, meta } = await readerService.listBookmarks(
    req.user,
    req.validatedQuery,
  );

  return Http.list(res, items, meta);
};

const addBookmark = async (req, res) => {
  const result = await readerService.addBookmark(
    req.user,
    req.validatedParams.novelId,
  );

  return Http.ok(res, result);
};

const removeBookmark = async (req, res) => {
  const result = await readerService.removeBookmark(
    req.user,
    req.validatedParams.novelId,
  );

  return Http.ok(res, result);
};

const listHistory = async (req, res) => {
  const { items, meta } = await readerService.listHistory(
    req.user,
    req.validatedQuery,
  );

  return Http.list(res, items, meta);
};

const saveProgress = async (req, res) => {
  const progress = await readerService.saveProgress(
    req.user,
    req.validatedBody,
  );

  return Http.ok(res, progress);
};

export default {
  listBookmarks,
  addBookmark,
  removeBookmark,
  listHistory,
  saveProgress,
};
