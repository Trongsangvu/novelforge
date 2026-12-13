import { errors } from "./messages.js";

export const Http = {
  ok(res, data, status = 200) {
    return res.status(status).json({ data });
  },

  list(res, items, meta) {
    return res.status(200).json({ data: items, meta });
  },

  accepted(res, { jobId, status = "QUEUED" }) {
    return res.status(202).json({ data: { jobId, status } });
  },

  error(res, code, details = []) {
    const { status, message } = errors[code] ?? errors.INTERNAL_ERROR;
    return res.status(status).json({ error: { code, message, details } });
  },

  serverError(res, err) {
    if (err) res.err = err;
    return this.error(res, "INTERNAL_ERROR");
  },
};
