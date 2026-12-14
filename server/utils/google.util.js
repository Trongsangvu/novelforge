import { OAuth2Client } from "google-auth-library";

import { config } from "../configs/constants.js";
import { AppError } from "./app-error.js";

let client;

// Verifies a Google ID token (signature, expiry, audience) and returns the profile fields we use.
export const verifyGoogleIdToken = async (idToken) => {
  const clientId = config.google.clientId;

  if (!clientId) {
    throw new AppError("GOOGLE_LOGIN_DISABLED");
  }

  client ??= new OAuth2Client(clientId);

  try {
    const ticket = await client.verifyIdToken({ idToken, audience: clientId });
    const {
      sub,
      email,
      email_verified: emailVerified,
      name,
    } = ticket.getPayload();

    return { sub, email, emailVerified: emailVerified === true, name };
  } catch {
    throw new AppError("GOOGLE_TOKEN_INVALID");
  }
};
