import { build } from "vite";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import process from "node:process";

const supported = ["chrome", "edge", "brave", "firefox", "opera"];
const choice = process.argv[2];
if (choice && choice !== "all" && !supported.includes(choice))
  throw new Error("Unknown browser build target");

for (const browser of choice === "all" ? supported : [choice ?? "chrome"]) {
  const outDir = choice ? join("dist-browsers", browser) : "dist";
  const target = browser === "firefox" ? "firefox153" : "chrome120";
  await build({ build: { outDir, target } });
  await build({
    configFile: "vite.content.config.ts",
    build: { outDir, target },
  });

  if (browser === "firefox") {
    const path = join(outDir, "manifest.json");
    const manifest = JSON.parse(await readFile(path, "utf8"));
    delete manifest.minimum_chrome_version;
    manifest.optional_permissions = manifest.optional_permissions.filter(
      (permission) => permission !== "declarativeNetRequest",
    );
    manifest.background = { page: "background.html" };
    manifest.browser_specific_settings = {
      gecko: {
        id: "skypatra@skypatra.ai",
        strict_min_version: "153.0",
        data_collection_permissions: { required: ["none"] },
      },
    };
    await writeFile(path, JSON.stringify(manifest, null, 2) + "\n");
    await writeFile(
      join(outDir, "background.html"),
      '<!doctype html><meta charset="utf-8"><script type="module" src="./background.js"></script>\n',
    );
  }
}
