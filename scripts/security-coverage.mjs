import { spawnSync } from "node:child_process";
import console from "node:console";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const reports = resolve("test-results");
mkdirSync(reports, { recursive: true });
const raw = mkdtempSync(resolve(reports, "security-v8-"));
const test = spawnSync(
  process.execPath,
  ["node_modules/vitest/vitest.mjs", "run", "--pool=threads"],
  {
    env: { ...process.env, NODE_V8_COVERAGE: raw },
    stdio: "inherit",
  },
);
if (test.error) throw test.error;
if (test.status !== 0) process.exit(test.status ?? 1);

const root = resolve("security");
const expected = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
  .map(({ name, parentPath }) => resolve(parentPath, name));
const files = new Map(
  expected.map((path) => [path, { functions: new Map(), ranges: new Map() }]),
);
for (const name of readdirSync(raw)) {
  const { result } = JSON.parse(readFileSync(resolve(raw, name), "utf8"));
  for (const script of result) {
    if (!script.url.startsWith("file:")) continue;
    const path = fileURLToPath(script.url);
    const fromRoot = relative(root, path);
    if (
      isAbsolute(fromRoot) ||
      fromRoot.startsWith(".." + sep) ||
      !files.has(path)
    )
      continue;
    const entry = files.get(path);
    for (const fn of script.functions) {
      fn.ranges.forEach(({ startOffset, endOffset, count }, i) => {
        const map = i === 0 ? entry.functions : entry.ranges;
        const key = `${startOffset}:${endOffset}`;
        map.set(key, (map.get(key) ?? false) || count > 0);
      });
    }
  }
}

function counts(kind) {
  const observed = [...files.values()].flatMap((file) => [
    ...file[kind].values(),
  ]);
  const covered = observed.filter(Boolean).length;
  return {
    covered,
    total: observed.length,
    percent: (100 * covered) / observed.length,
  };
}
const missing = [...files]
  .filter(([, value]) => value.functions.size === 0)
  .map(([path]) => relative(root, path).split(sep).join("/"));
const summary = {
  scope: "security/**/*.ts",
  sourceFiles: files.size,
  missing,
  functions: counts("functions"),
  nestedV8Ranges: counts("ranges"),
  threshold: 85,
};
const json = JSON.stringify(summary, null, 2) + "\n";
mkdirSync("coverage", { recursive: true });
writeFileSync(resolve("coverage", "security-coverage.json"), json);
console.log(json);
if (missing.length || !(summary.functions.percent >= summary.threshold))
  process.exitCode = 1;
