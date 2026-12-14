import assert from "node:assert/strict";
import { afterEach, before, describe, mock, test } from "node:test";

Object.assign(process.env, {
  NODE_ENV: "test",
  WEB_ORIGIN: "http://localhost:3000",
  DATABASE_URL: "postgresql://u:p@127.0.0.1:5432/test",
  REDIS_URL: "redis://127.0.0.1:6379",
  JWT_ACCESS_SECRET: "a".repeat(32),
  JWT_REFRESH_SECRET: "b".repeat(32),
});

let authService;
let prisma;

before(async () => {
  prisma = (await import("../../configs/prisma-client.js")).default;
  authService = (await import("../../services/auth.service.js")).default;
});

const profile = (over = {}) => ({
  sub: "google-123",
  email: "An@Example.com",
  emailVerified: true,
  name: "Nguyen An",
  ...over,
});
const verifyOk = (over) => async () => profile(over);
const dbUser = (over = {}) => ({
  id: "u1",
  email: "an@example.com",
  displayName: "Nguyen An",
  role: "READER",
  status: "ACTIVE",
  googleId: "google-123",
  passwordHash: null,
  ...over,
});

// Prisma delegates are proxies (mock.method cannot see their methods), so assign and restore by hand.
const restores = [];
const replace = (delegate, name, impl) => {
  const original = delegate[name];
  const fn = mock.fn(impl);
  delegate[name] = fn;
  restores.push(() => {
    delegate[name] = original;
  });
  return fn;
};

const stub = ({ byGoogle = null, byEmail = null } = {}) => ({
  findUnique: replace(prisma.user, "findUnique", async ({ where }) =>
    where.googleId ? byGoogle : byEmail,
  ),
  create: replace(prisma.user, "create", async ({ data }) =>
    dbUser({ ...data, id: "new" }),
  ),
  update: replace(prisma.user, "update", async ({ data }) =>
    dbUser({ ...byEmail, ...data }),
  ),
  token: replace(prisma.refreshToken, "create", async () => ({})),
});

afterEach(() => {
  while (restores.length) restores.pop()();
});

describe("F-AU-07 login with Google", () => {
  test("new Google user is created as READER without a password and gets a session", async () => {
    const db = stub();
    const session = await authService.loginWithGoogle("t", verifyOk());

    const data = db.create.mock.calls[0].arguments[0].data;
    assert.equal(data.email, "an@example.com");
    assert.equal(data.googleId, "google-123");
    assert.equal(data.displayName, "Nguyen An");
    assert.equal("passwordHash" in data, false);
    assert.equal("role" in data, false); // schema default = READER
    assert.ok(session.accessToken);
    assert.ok(session.refreshToken);
    assert.equal(db.token.mock.callCount(), 1);
    assert.deepEqual(Object.keys(session.user).sort(), [
      "displayName",
      "email",
      "id",
      "role",
    ]);
  });

  test("existing Google-linked user logs in without creating or updating", async () => {
    const db = stub({ byGoogle: dbUser() });
    const session = await authService.loginWithGoogle("t", verifyOk());

    assert.equal(session.user.id, "u1");
    assert.equal(db.create.mock.callCount(), 0);
    assert.equal(db.update.mock.callCount(), 0);
  });

  test("existing email account is linked to the Google id", async () => {
    const existing = dbUser({ googleId: null, passwordHash: "hash" });
    const db = stub({ byEmail: existing });
    const session = await authService.loginWithGoogle("t", verifyOk());

    assert.equal(session.user.id, "u1");
    assert.equal(db.create.mock.callCount(), 0);
    assert.deepEqual(db.update.mock.calls[0].arguments[0], {
      where: { id: "u1" },
      data: { googleId: "google-123" },
    });
  });

  test("unverified Google email is rejected and nothing is written", async () => {
    const db = stub();
    await assert.rejects(
      authService.loginWithGoogle("t", verifyOk({ emailVerified: false })),
      { code: "GOOGLE_TOKEN_INVALID" },
    );
    assert.equal(db.create.mock.callCount(), 0);
    assert.equal(db.update.mock.callCount(), 0);
  });

  test("invalid token from the verifier is propagated and creates no session", async () => {
    const db = stub();
    const { AppError } = await import("../../utils/app-error.js");
    const verify = async () => {
      throw new AppError("GOOGLE_TOKEN_INVALID");
    };
    await assert.rejects(authService.loginWithGoogle("bad", verify), {
      code: "GOOGLE_TOKEN_INVALID",
    });
    assert.equal(db.token.mock.callCount(), 0);
  });

  test("locked account cannot log in with Google and gets no session", async () => {
    const db = stub({ byGoogle: dbUser({ status: "LOCKED" }) });
    await assert.rejects(authService.loginWithGoogle("t", verifyOk()), {
      code: "ACCOUNT_LOCKED",
    });
    assert.equal(db.token.mock.callCount(), 0);
  });

  test("password login for a Google-only account fails like a wrong password", async () => {
    stub({ byEmail: dbUser() });
    await assert.rejects(
      authService.login({ email: "an@example.com", password: "whatever123" }),
      { code: "INVALID_CREDENTIALS" },
    );
  });

  test("verifier without GOOGLE_CLIENT_ID reports the feature as disabled", async () => {
    const { verifyGoogleIdToken } = await import("../../utils/google.util.js");
    await assert.rejects(verifyGoogleIdToken("x".repeat(30)), {
      code: "GOOGLE_LOGIN_DISABLED",
    });
  });
});
