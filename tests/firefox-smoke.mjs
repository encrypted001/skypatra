import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import console from "node:console";
import { mkdir, mkdtemp, readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";
import { performance } from "node:perf_hooks";
import { URL } from "node:url";

const output = resolve("test-results-firefox");
await mkdir(output, { recursive: true });
const profile = await mkdtemp(join(output, "firefox-"));
const uuid = "fd84d0cc-67d4-4a49-b75f-bd7666f013d0";
const addon = "skypatra@skypatra.ai";
await writeFile(
  join(profile, "user.js"),
  [
    `user_pref("extensions.webextensions.uuids", ${JSON.stringify(JSON.stringify({ [addon]: uuid }))});`,
    'user_pref("network.proxy.type", 1);',
    'user_pref("network.proxy.http", "127.0.0.1");',
    'user_pref("network.proxy.http_port", 1);',
    'user_pref("network.proxy.ssl", "127.0.0.1");',
    'user_pref("network.proxy.ssl_port", 1);',
    'user_pref("browser.startup.page", 0);',
  ].join("\n"),
);

const started = performance.now();
const firefox = spawn(
  process.env.SKYPATRA_TEST_FIREFOX ?? "firefox",
  [
    "-headless",
    "-no-remote",
    "-new-instance",
    "-profile",
    profile,
    "--remote-debugging-port",
    "0",
    "about:blank",
  ],
  {
    env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: "1" },
    windowsHide: true,
    stdio: ["ignore", "ignore", "pipe"],
  },
);
let socket;
const pending = new Map();
let sequence = 0;

function command(method, params = {}) {
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    const timer = globalThis.setTimeout(() => {
      pending.delete(id);
      reject(new Error(`${method} timed out`));
    }, 15000);
    pending.set(id, (message) => {
      globalThis.clearTimeout(timer);
      if (message.type === "error")
        reject(new Error(`${method}: ${message.message}`));
      else resolve(message.result);
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

try {
  const endpoint = await new Promise((resolve, reject) => {
    let log = "";
    const timer = globalThis.setTimeout(
      () => reject(new Error("Firefox BiDi startup timed out")),
      45000,
    );
    firefox.once("error", (error) => {
      globalThis.clearTimeout(timer);
      reject(error);
    });
    firefox.once("exit", (code) => {
      globalThis.clearTimeout(timer);
      reject(new Error(`Firefox exited with ${code}`));
    });
    firefox.stderr.on("data", (data) => {
      log += String(data);
      const found = log.match(/WebDriver BiDi listening on (ws:\/\/\S+)/);
      if (found) {
        globalThis.clearTimeout(timer);
        resolve(found[1] + "/session");
      }
      log = log.slice(-4096);
    });
  });
  socket = new globalThis.WebSocket(endpoint);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    const reply = pending.get(message.id);
    if (reply) {
      pending.delete(message.id);
      reply(message);
    }
  });
  const { capabilities } = await command("session.new", {
    capabilities: { alwaysMatch: {} },
  });
  const startupMs = performance.now() - started;
  const packagePath = resolve("dist-browsers/firefox");
  const manifest = JSON.parse(
    await readFile(join(packagePath, "manifest.json"), "utf8"),
  );
  const { extension } = await command("webExtension.install", {
    extensionData: { type: "path", path: packagePath },
  });
  assert.equal(extension, addon);

  const { contexts } = await command("browsingContext.getTree", {
    maxDepth: 0,
  });
  const context = contexts.find(({ url }) => url === "about:blank")?.context;
  assert.ok(context, "Firefox did not open its initial about:blank tab");
  const base = `moz-extension://${uuid}`;
  async function navigate(path) {
    return command("browsingContext.navigate", {
      context,
      url: new URL(path, base).href,
      wait: "complete",
    });
  }
  async function evaluate(expression) {
    const result = await command("script.evaluate", {
      expression,
      target: { context },
      awaitPromise: true,
    });
    assert.equal(result.type, "success", result.exceptionDetails?.text);
    return JSON.parse(result.result.value);
  }
  async function waitFor(expression) {
    for (let attempt = 0; attempt < 75; attempt++) {
      if (await evaluate(`JSON.stringify(!!(${expression}))`)) return;
      await delay(100);
    }
    assert.fail(`Timed out waiting for ${expression}`);
  }
  async function message(payload) {
    return evaluate(
      `browser.runtime.sendMessage(${JSON.stringify(payload)}).then(JSON.stringify)`,
    );
  }

  const dashboardStarted = performance.now();
  await navigate("/index.html");
  await waitFor('document.body.textContent.includes("AI website protection")');
  const dashboardMs = performance.now() - dashboardStarted;
  assert.equal(
    (await message({ type: "preferences.get" })).browser.automatic,
    false,
  );
  assert.deepEqual(
    await evaluate(
      "browser.permissions.getAll().then(p => JSON.stringify(p.origins))",
    ),
    [],
  );
  assert.deepEqual(
    await evaluate(
      "browser.scripting.getRegisteredContentScripts().then(JSON.stringify)",
    ),
    [],
  );
  assert.equal(
    (await message({ type: "preferences.mode", mode: "strict" })).mode,
    "strict",
  );
  assert.equal(
    await evaluate(
      'browser.storage.local.get("preferences").then(row => JSON.stringify(typeof row.preferences))',
    ),
    "string",
  );
  await navigate("/index.html#settings");
  const settings = await message({ type: "preferences.export" });
  assert.equal(settings.mode, "strict");
  assert.equal(settings.version, 1);
  assert.equal(settings.backend, undefined);
  const imported = await message({
    type: "preferences.import",
    settings: {
      ...settings,
      mode: "balanced",
      browser: { ...settings.browser, automatic: true },
    },
  });
  assert.equal(
    imported.mode,
    "balanced",
    imported.ok === false
      ? "The background rejected the valid portable settings fixture"
      : "The import did not return the selected mode",
  );
  assert.equal(imported.browser.automatic, false);
  assert.deepEqual(
    await evaluate(
      "browser.permissions.getAll().then(p => JSON.stringify(p.origins))",
    ),
    [],
  );

  const workerFile = (await readdir(join(packagePath, "assets"))).find((file) =>
    file.startsWith("inspection.worker-"),
  );
  assert.ok(workerFile);
  const scan = await evaluate(`new Promise((resolve, reject) => {
    const worker = new Worker(browser.runtime.getURL(${JSON.stringify("assets/" + workerFile)}), { type: "module" });
    worker.onmessage = ({ data }) => {
      worker.terminate();
      resolve(JSON.stringify(data));
    };
    worker.onerror = () => reject(new Error("Offline inspection worker failed"));
    worker.postMessage(${JSON.stringify({
      text: "password=OnlySyntheticFirefoxFixture77",
      policy: imported.policy,
    })});
  })`);
  assert.equal(scan.ok, true);
  assert.equal(scan.result.redactedText, "password=[REDACTED_PASSWORD]");

  await navigate("/popup.html");
  await waitFor('document.body.textContent.includes("Quick Inspection")');
  assert.equal((await message({ type: "preferences.get" })).mode, "balanced");
  await navigate("/index.html");
  assert.equal((await message({ type: "preferences.get" })).mode, "balanced");
  console.log(
    JSON.stringify({
      firefox: capabilities.browserVersion,
      version: manifest.version,
      startupMs,
      dashboardMs,
      inspectionMs: scan.elapsedMs,
    }),
  );
  await command("browser.close");
} finally {
  socket?.close();
  if (firefox.exitCode === null) firefox.kill();
}
