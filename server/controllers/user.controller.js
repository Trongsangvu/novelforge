import { Http } from "../configs/response.js";
import userService from "../services/user.service.js";

const list = async (req, res) => {
  const { items, meta } = await userService.list(req.validatedQuery);

  return Http.list(res, items, meta);
};

const update = async (req, res) => {
  const user = await userService.update(
    req.user,
    req.validatedParams.id,
    req.validatedBody,
  );

  return Http.ok(res, user);
};

export default { list, update };
