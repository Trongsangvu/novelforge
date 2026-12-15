import multer from "multer";

export const COVER_MAX_BYTES = 5 * 1024 * 1024;

const coverUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: COVER_MAX_BYTES, files: 1, fields: 0 },
}).single("file");

/** multipart/form-data with one image in field `file` (<= 5 MB), kept in memory as `req.file`. */
export const uploadCover = (req, res, next) => coverUpload(req, res, next);
