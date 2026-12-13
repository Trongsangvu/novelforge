import nodemailer from "nodemailer";

import { config } from "../configs/constants.js";
import { logger } from "./log.util.js";

const { smtp } = config;

const transporter = smtp.host
  ? nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: smtp.user ? { user: smtp.user, pass: smtp.password } : undefined,
    })
  : null;

/**
 * Sends an email without making the caller wait or fail (so response time does not reveal
 * whether the address exists). Without SMTP_HOST nothing is sent; in development the
 * message is logged so the flow can be tested.
 */
export const sendMailInBackground = ({ to, subject, text }) => {
  if (!transporter) {
    if (config.isProduction)
      logger.warn({ subject }, "[Mail] SMTP_HOST is not set; email not sent");
    else logger.info(`[Mail:dev] to=${to} subject="${subject}"\n${text}`);
    return;
  }

  transporter.sendMail({ from: smtp.from, to, subject, text }).catch((err) => {
    logger.error({ err }, "[Mail] Send failed");
  });
};

export const closeMailer = () => transporter?.close();
