import assert from "node:assert/strict";
import { test } from "node:test";

import {
  checkFeatureMap,
  parseApiDoc,
  parseRoutes,
  parseSpec,
} from "../../scripts/feature-map.js";

const base = () => ({
  map: {
    features: {
      "F-AU-01": {
        status: "implemented",
        endpoints: ["POST /auth/login"],
        files: ["routes/index.js"],
        tests: [],
      },
    },
  },
  spec: { "F-AU-01": "Đăng ký" },
  apiDoc: new Set(["POST /auth/login"]),
  routes: new Set(["POST /auth/login"]),
});

test("consistent map has no errors", () => {
  assert.deepEqual(checkFeatureMap(base()), []);
});

test("route without a feature is reported", () => {
  const ctx = base();
  ctx.routes.add("GET /auth/me");
  ctx.apiDoc.add("GET /auth/me");
  assert.match(checkFeatureMap(ctx).join("\n"), /GET \/auth\/me chưa gắn/);
});

test("route missing from API.md is reported", () => {
  const ctx = base();
  ctx.apiDoc.clear();
  assert.match(checkFeatureMap(ctx).join("\n"), /chưa có trong docs\/API\.md/);
});

test("done without tests is rejected", () => {
  const ctx = base();
  ctx.map.features["F-AU-01"].status = "done";
  assert.match(checkFeatureMap(ctx).join("\n"), /done nhưng chưa có test/);
});

test("planned feature that already has code is rejected", () => {
  const ctx = base();
  ctx.map.features["F-AU-01"].status = "planned";
  assert.match(checkFeatureMap(ctx).join("\n"), /planned nhưng đã khai báo/);
});

test("missing file and spec drift are reported", () => {
  const ctx = base();
  ctx.map.features["F-AU-01"].files = ["nope.js"];
  ctx.spec["F-XX-01"] = "Mới";
  const out = checkFeatureMap(ctx).join("\n");
  assert.match(out, /file không tồn tại: nope\.js/);
  assert.match(out, /F-XX-01: có trong SPEC\.md nhưng thiếu/);
});

test("parsers read the real routes and docs", () => {
  assert.ok(parseRoutes().has("POST /auth/login"));
  assert.ok(
    parseApiDoc("| POST | `/auth/login` | Public | x |").has(
      "POST /auth/login",
    ),
  );
  assert.equal(
    parseSpec("| F-AU-01 | Đăng ký | tiêu chí |")["F-AU-01"],
    "Đăng ký",
  );
});
