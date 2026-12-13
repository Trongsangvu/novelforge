import { Http } from "../configs/response.js";

export const validateRequest = (schema) => (req, res, next) => {
  const result = schema.safeParse({
    body: req.body,
    query: req.query,
    params: req.params,
  });

  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      path: issue.path.slice(1).join(".") || undefined,
      message: issue.message,
    }));
    return Http.error(res, "VALIDATION_ERROR", details);
  }

  req.validatedBody = result.data.body;
  req.validatedQuery = result.data.query;
  req.validatedParams = result.data.params;
  next();
};
