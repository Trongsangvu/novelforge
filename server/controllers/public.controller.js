import { Http } from "../configs/response.js";
import publicService from "../services/public.service.js";

const listNovels = async (req, res) => {
  const { items, meta } = await publicService.listNovels(req.validatedQuery);

  return Http.list(res, items, meta);
};

const featured = async (_req, res) => {
  return Http.ok(res, await publicService.featured());
};

const rankings = async (req, res) => {
  return Http.ok(res, await publicService.rankings(req.validatedQuery));
};

const getNovel = async (req, res) => {
  return Http.ok(res, await publicService.getNovel(req.validatedParams.slug));
};

const listChapters = async (req, res) => {
  const { items, meta } = await publicService.listChapters(
    req.validatedParams.slug,
    req.validatedQuery,
  );

  return Http.list(res, items, meta);
};

const getChapter = async (req, res) => {
  const { slug, number } = req.validatedParams;

  return Http.ok(res, await publicService.getChapter(slug, number));
};

const listGenres = async (_req, res) => {
  return Http.ok(res, await publicService.listGenres());
};

const updates = async (req, res) => {
  return Http.ok(res, await publicService.updates(req.validatedQuery));
};

export default {
  listNovels,
  featured,
  rankings,
  getNovel,
  listChapters,
  getChapter,
  listGenres,
  updates,
};
