import { config } from "../configs/constants.js";
import { Http } from "../configs/response.js";
import authService from "../services/auth.service.js";
import { sendMailInBackground } from "../utils/mail.util.js";
import { durationToMs } from "../utils/token.util.js";

const COOKIE_NAME = "nf_refresh";

const cookieBase = {
  httpOnly: true,
  secure: config.isProduction,
  sameSite: "lax",
  path: "/api/v1/auth",
};

const setRefreshCookie = (res, refreshToken) => {
  res.cookie(COOKIE_NAME, refreshToken, {
    ...cookieBase,
    maxAge: durationToMs(config.auth.refreshTtl),
  });
};

const clearRefreshCookie = (res) => {
  res.clearCookie(COOKIE_NAME, cookieBase);
};

const sendSession = (
  res,
  { accessToken, refreshToken, user },
  status = 200,
) => {
  setRefreshCookie(res, refreshToken);
  return Http.ok(res, { accessToken, user }, status);
};

const register = async (req, res) => {
  const session = await authService.register(req.validatedBody);
  return sendSession(res, session, 201);
};

const login = async (req, res) => {
  const session = await authService.login(req.validatedBody);
  return sendSession(res, session);
};

const googleLogin = async (req, res) => {
  const session = await authService.loginWithGoogle(req.validatedBody.idToken);
  return sendSession(res, session);
};

const refresh = async (req, res) => {
  try {
    const session = await authService.refresh(req.cookies[COOKIE_NAME]);
    return sendSession(res, session);
  } catch (err) {
    if (err.code === "UNAUTHENTICATED") {
      clearRefreshCookie(res);
    }

    throw err;
  }
};

const logout = async (req, res) => {
  await authService.logout(req.cookies[COOKIE_NAME]);
  clearRefreshCookie(res);

  return Http.ok(res, { loggedOut: true });
};

const me = (req, res) => {
  return Http.ok(res, { user: req.user });
};

const forgotPassword = async (req, res) => {
  const reset = await authService.createPasswordReset(req.validatedBody.email);

  if (reset) {
    sendMailInBackground({
      to: reset.user.email,
      subject: "Đặt lại mật khẩu novelforge",
      text: `Xin chào ${reset.user.displayName},

Đặt lại mật khẩu (link hết hạn sau 30 phút):
${config.webOrigin}/reset-password?token=${reset.token}

Nếu bạn không yêu cầu, hãy bỏ qua email này.`,
    });
  }

  return Http.ok(res, { accepted: true });
};

const resetPassword = async (req, res) => {
  await authService.resetPassword(req.validatedBody);
  return Http.ok(res, { reset: true });
};

export default {
  register,
  login,
  googleLogin,
  refresh,
  logout,
  me,
  forgotPassword,
  resetPassword,
};
