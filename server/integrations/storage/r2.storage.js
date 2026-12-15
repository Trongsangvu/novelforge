import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

import { config } from "../../configs/constants.js";
import { AppError } from "../../utils/app-error.js";

const { accountId, accessKeyId, secretAccessKey, bucket, publicUrl } = config.r2;

let client;

const isConfigured = () => {
  return Boolean(accountId && accessKeyId && secretAccessKey && publicUrl);
};

const getClient = () => {
  if (!isConfigured()) throw new AppError("STORAGE_NOT_CONFIGURED");
  client ??= new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
  return client;
};

const putObject = async (key, body, contentType) => {
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: body,
    ContentType: contentType,
    CacheControl: "public, max-age=31536000",
  });

  await getClient().send(command);
};

const deleteObject = async (key) => {
  const command = new DeleteObjectCommand({
    Bucket: bucket,
    Key: key,
  });

  await getClient().send(command);
};

const publicObjectUrl = (key, version) => {
  if (!key || !publicUrl) {
    return null;
  }

  const baseUrl = publicUrl.replace(/\/$/, "");
  const url = `${baseUrl}/${key}`;

  if (!version) {
    return url;
  }

  return `${url}?v=${new Date(version).getTime()}`;
};

export default {
  isConfigured,
  putObject,
  deleteObject,
  publicObjectUrl,
};
