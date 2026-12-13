// Feature map: docs/features.json <-> docs/SPEC.md <-> docs/API.md <-> routes in code.
//   node scripts/feature-map.js check    fail (exit 1) on any drift
//   node scripts/feature-map.js render   regenerate docs/FEATURE_MAP.md
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SERVER = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DOCS = resolve(SERVER, "..", "docs");
const STATUSES = ["planned", "implemented", "done"];
const METHODS = "get|post|put|patch|delete";

const read = (p) => readFileSync(p, "utf8");

/** Feature ids + titles from SPEC.md tables: `| F-AU-01 | Title | ... |`. */
export const parseSpec = (md) =>
  Object.fromEntries(
    [...md.matchAll(/^\| (F-[A-Z]{2}-\d{2}) \| ([^|]+?) \|/gm)].map((m) => [
      m[1],
      m[2],
    ]),
  );

/** `METHOD /path` rows from API.md tables: `| POST | \`/auth/login\` | ...`. */
export const parseApiDoc = (md) =>
  new Set(
    [
      ...md.matchAll(
        new RegExp(`^\\| (${METHODS.toUpperCase()}) \\| \`([^\`]+)\``, "gm"),
      ),
    ].map((m) => `${m[1]} ${m[2].replace(/\?.*$/, "")}`),
  );

/** Routes declared in routes/*.js, prefixed by the mounts in routes/index.js. */
export const parseRoutes = (serverDir = SERVER) => {
  const index = read(join(serverDir, "routes/index.js"));
  const imports = Object.fromEntries(
    [...index.matchAll(/import (\w+) from "\.\/([^"]+)"/g)].map((m) => [
      m[1],
      m[2],
    ]),
  );
  const routes = new Set();
  for (const [, prefix, name] of index.matchAll(
    /router\.use\("([^"]*)",\s*(\w+)\)/g,
  )) {
    const file = imports[name];
    if (!file) continue;
    const src = read(join(serverDir, "routes", file));
    for (const m of src.matchAll(
      new RegExp(`router\\.(${METHODS})\\(\\s*"([^"]*)"`, "g"),
    )) {
      const path = prefix + (m[2] === "/" ? "" : m[2]) || "/";
      routes.add(`${m[1].toUpperCase()} ${path}`);
    }
  }
  return routes;
};

/** Returns a list of human-readable problems; empty list means the map is consistent. */
export const checkFeatureMap = ({
  map,
  spec,
  apiDoc,
  routes,
  serverDir = SERVER,
}) => {
  const errors = [];
  const features = map.features ?? {};

  for (const id of Object.keys(spec))
    if (!features[id])
      errors.push(
        `${id}: có trong SPEC.md nhưng thiếu trong docs/features.json`,
      );
  for (const id of Object.keys(features))
    if (!spec[id])
      errors.push(`${id}: có trong features.json nhưng không có trong SPEC.md`);

  const claimed = new Map();
  for (const [id, f] of Object.entries(features)) {
    if (!STATUSES.includes(f.status)) {
      errors.push(
        `${id}: status "${f.status}" không hợp lệ (${STATUSES.join(" | ")})`,
      );
      continue;
    }
    const code = [...(f.endpoints ?? []), ...(f.files ?? [])];

    if (f.status === "planned" && code.length)
      errors.push(
        `${id}: status planned nhưng đã khai báo endpoint/file, đổi sang implemented hoặc bỏ khai báo`,
      );
    if (f.status !== "planned" && !(f.endpoints?.length || f.files?.length))
      errors.push(
        `${id}: status ${f.status} nhưng không trỏ tới file/endpoint nào`,
      );
    if (f.status === "done" && !f.tests?.length)
      errors.push(
        `${id}: status done nhưng chưa có test, hạ xuống implemented hoặc thêm test`,
      );
    if (f.status !== "done" && f.tests?.length)
      errors.push(
        `${id}: có test nhưng status ${f.status}, kiểm tra lại có thể nâng lên done`,
      );

    for (const p of [...(f.files ?? []), ...(f.tests ?? [])]) {
      if (!existsSync(join(serverDir, p)))
        errors.push(`${id}: file không tồn tại: ${p}`);
    }
    for (const ep of f.endpoints ?? []) {
      if (!routes.has(ep))
        errors.push(`${id}: endpoint ${ep} không có trong routes/`);
      if (!apiDoc.has(ep))
        errors.push(`${id}: endpoint ${ep} chưa có trong docs/API.md`);
      if (claimed.has(ep))
        errors.push(`${id}: endpoint ${ep} đã thuộc ${claimed.get(ep)}`);
      claimed.set(ep, id);
    }
  }

  for (const r of routes) {
    if (!claimed.has(r))
      errors.push(`route ${r} chưa gắn vào tính năng nào trong features.json`);
    if (!apiDoc.has(r)) errors.push(`route ${r} chưa có trong docs/API.md`);
  }
  return errors;
};

export const renderMarkdown = ({ map, spec }) => {
  const features = map.features;
  const count = (s) =>
    Object.values(features).filter((f) => f.status === s).length;
  const icon = {
    planned: "⬜ planned",
    implemented: "🟨 implemented",
    done: "✅ done",
  };
  const rows = Object.entries(features).map(
    ([id, f]) =>
      `| ${id} | ${spec[id] ?? ""} | ${icon[f.status]} | ${(f.endpoints ?? []).map((e) => `\`${e}\``).join("<br>")} | ${(f.tests ?? []).map((t) => `\`${t}\``).join("<br>")} |`,
  );
  return [
    "<!-- Sinh tự động từ docs/features.json bằng `yarn features:render`. Không sửa tay. -->",
    "# Bản đồ tính năng",
    "",
    `Tổng ${Object.keys(features).length}: ✅ done ${count("done")} · 🟨 implemented ${count("implemented")} · ⬜ planned ${count("planned")}`,
    "",
    "`implemented` = có code nhưng chưa có test chứng minh tiêu chí chấp nhận. Chỉ nâng lên `done` khi test đã có (xem mục Kiểm chứng trong AGENTS.md).",
    "",
    "| Mã | Chức năng | Trạng thái | Endpoint | Test |",
    "| --- | --- | --- | --- | --- |",
    ...rows,
    "",
  ].join("\n");
};

const load = () => ({
  map: JSON.parse(read(join(DOCS, "features.json"))),
  spec: parseSpec(read(join(DOCS, "SPEC.md"))),
  apiDoc: parseApiDoc(read(join(DOCS, "API.md"))),
  routes: parseRoutes(),
});

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const cmd = process.argv[2];
  const ctx = load();
  const out = join(DOCS, "FEATURE_MAP.md");
  if (cmd === "render") {
    writeFileSync(out, renderMarkdown(ctx));
    console.log("Wrote docs/FEATURE_MAP.md");
  } else if (cmd === "check") {
    const errors = checkFeatureMap(ctx);
    const fresh = renderMarkdown(ctx);
    if (!existsSync(out) || read(out).replace(/\r\n/g, "\n") !== fresh) {
      errors.push(
        "docs/FEATURE_MAP.md đã cũ, chạy `yarn features:render` rồi commit",
      );
    }
    if (errors.length) {
      console.error(
        `Feature map có ${errors.length} lỗi:\n- ${errors.join("\n- ")}`,
      );
      process.exit(1);
    }
    console.log(
      `Feature map OK (${Object.keys(ctx.map.features).length} tính năng, ${ctx.routes.size} route)`,
    );
  } else {
    console.error("Usage: node scripts/feature-map.js check|render");
    process.exit(2);
  }
}
