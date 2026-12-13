import { config } from "../configs/constants.js";
import userService from "../services/user.service.js";
import { logError, logInfo } from "../utils/log.util.js";

/** Called once at startup: creates the first admin from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD. */
const initAdmin = async () => {
  const { email, password } = config.seedAdmin;
  if (!email || !password) return;

  try {
    const { status } = await userService.createAdmin({ email, password });

    const messages = {
      created: `[Admin] Created admin account ${email}`,
      exists: `[Admin] ${email} is already an admin`,
      conflict: `[Admin] ${email} is registered as a non-admin account: not changed`,
    };

    logInfo(messages[status]);
  } catch (error) {
    logError(error);
    logInfo("[Admin] Could not create the admin account");
  }
};

export default { initAdmin };
