import { expect, test } from "@playwright/test";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { cp, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { inspectPage } from "../../extension/src/pageSignals";
import { scoreSite, shouldWarnSite } from "../../security/siteRisk";
import { launchExtension } from "./launch-extension";

test("local page checks return fixed evidence without exposing fields or URLs", async ({
  browserName,
}, info) => {
  expect(browserName).toBe("chromium");
  test.setTimeout(120000);
  const origin = "https://login.fixture.example";
  const lookalike = "https://google-login.fixture.example";
  const endpoint = "https://phase13-fixture.onrender.com";
  const extension = info.outputPath("extension");
  await cp(resolve(process.env.SKYPATRA_TEST_BUILD ?? "dist"), extension, {
    recursive: true,
  });
  const manifestPath = resolve(extension, "manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  // Seed the two fixture origins because the test opens a popup document directly.
  manifest.host_permissions = [
    origin + "/*",
    lookalike + "/*",
    endpoint + "/*",
  ];
  manifest.permissions.push("declarativeNetRequest");
  delete manifest.optional_permissions;
  await writeFile(manifestPath, JSON.stringify(manifest));
  const profile = info.outputPath("profile");
  let context = await launchExtension(profile, extension);
  try {
    const worker =
      context.serviceWorkers()[0] ??
      (await context.waitForEvent("serviceworker"));
    const popup = await context.newPage();
    await context.setOffline(true);
    const requests: string[] = [];
    await context.route(/^https?:\/\//u, async (route) => {
      if (
        route.request().isNavigationRequest() &&
        [origin, lookalike].includes(new URL(route.request().url()).origin)
      )
        await route.fulfill({
          contentType: "text/html",
          body: "<main>Local fixture</main>",
        });
      else {
        requests.push(route.request().url());
        await route.abort();
      }
    });
    await popup.goto(worker.url().replace(/background.js$/, "popup.html"));
    const check = popup.getByRole("button", { name: "Check current page" });
    const region = popup.getByRole("region", { name: "Page security" });
    await check.click();
    await expect(region.getByRole("alert")).toBeVisible();
    const tab = await context.newPage();
    await tab.goto(origin);
    await tab.bringToFront();
    const localized = [
      [
        "en",
        "Urgent! Verify your account immediately.",
        "Sign in to your account.",
      ],
      [
        "es",
        "¡Urgente! Verifique su cuenta inmediatamente.",
        "Inicie sesión en su cuenta.",
      ],
      [
        "fr",
        "Urgent ! Vérifiez votre compte immédiatement.",
        "Connectez-vous à votre compte.",
      ],
      ["hi", "ज़रूरी सूचना। तुरंत अपने खाते की पुष्टि करें।", "अपने खाते में साइन इन करें।"],
      [
        "ja",
        "緊急です。今すぐアカウントを確認してください。",
        "アカウントにログインしてください。",
      ],
    ] as const;
    const results = [];
    for (const [language, pressure, benign] of localized) {
      const evaluated = [];
      for (const variant of ["benign", "structural", "pressure"] as const) {
        await tab.evaluate(
          ({ language, message, variant }) => {
            document.documentElement.lang = language;
            const form = document.createElement("form");
            form.method = "post";
            form.action =
              variant === "structural"
                ? "http://elsewhere.invalid/send"
                : "/session";
            const input = document.createElement("input");
            input.type = "password";
            document.body.replaceChildren(message);
            if (variant !== "pressure") {
              form.append(input);
              document.body.append(form);
            }
            if (variant === "pressure") {
              const link = document.createElement("a");
              link.href = "https://elsewhere.invalid";
              link.textContent = location.origin;
              document.body.append(link);
            }
          },
          {
            language,
            message: variant === "benign" ? benign : pressure,
            variant,
          },
        );
        const report = await tab.evaluate(inspectPage);
        const score = scoreSite(report.signals);
        evaluated.push(shouldWarnSite(score));
      }
      expect(evaluated[0], language + " benign").toBe(false);
      expect(evaluated[1], language + " credential form").toBe(true);
      results.push({ language, pressureWarned: evaluated[2] });
    }
    console.log(JSON.stringify({ localizedPageChecks: results }));
    await tab.reload();
    await tab.evaluate(() => {
      const form = document.createElement("form");
      form.method = "post";
      form.action = "/session";
      const input = document.createElement("input");
      input.type = "password";
      input.value = "SyntheticValueOnly";
      form.append(input);
      document.body.append(form);
    });
    await check.click();
    await expect(region).toContainText("No indicators found");
    await expect(region).toContainText("0/100");
    const second = await context.newPage();
    await second.goto(lookalike);
    await second.bringToFront();
    await expect(region).not.toContainText("0/100");
    await check.click();
    await expect(region).toContainText("possible brand lookalike");
    await tab.bringToFront();
    await expect(region).not.toContainText("possible brand lookalike");
    await second.close();
    await check.click();
    await expect(region).toContainText("0/100");
    await tab.goto(origin + "/?next=https%3A%2F%2Felsewhere.invalid%2F");
    await expect(region).not.toContainText("No indicators found");
    await tab.evaluate(() => {
      const form = document.createElement("form");
      form.method = "post";
      form.action = "/session";
      const input = document.createElement("input");
      input.type = "password";
      input.name = "action";
      input.value = "SyntheticValueOnly";
      const submit = document.createElement("button");
      submit.setAttribute("formaction", "http://elsewhere.invalid/submit");
      form.append(input, submit);
      const link = document.createElement("a");
      link.textContent = "https://login.fixture.example";
      link.href = "https://elsewhere.invalid";
      const script = document.createElement("script");
      script.type = "module";
      script.src = "data:text/plain,fixture";
      document.body.append(
        form,
        link,
        script,
        "Urgent! Verify your account immediately.",
        "Send us bitcoin for guaranteed returns.",
      );
    });
    await check.click();
    await expect(region).toContainText("Suspicious indicators");
    for (const phrase of [
      "redirect parameter",
      "differs from its destination",
      "password field",
      "sensitive form sends",
      "unencrypted",
      "script uses",
      "time-pressure",
      "cryptocurrency offer",
    ]) {
      await expect(region).toContainText(phrase);
    }
    await expect(region).not.toContainText(
      /SyntheticValueOnly|elsewhere\.invalid|login\.fixture/,
    );
    await expect(tab.locator("input")).toHaveValue("SyntheticValueOnly");
    await expect(region).toContainText("100/100");
    await region
      .getByRole("button", { name: "Report false positive locally" })
      .click();
    await expect(region).toContainText("Saved locally");
    await tab.evaluate(() => {
      for (let i = 0; i < 3100; i++)
        document.body.append(document.createElement("span"));
    });
    const durations: number[] = [];
    for (let i = 0; i < 3; i++) {
      const start = performance.now();
      await check.click();
      await expect(region).toContainText("Only part of this page was checked");
      durations.push(performance.now() - start);
    }
    console.log(
      JSON.stringify({ cappedPageCheckMs: durations.map(Math.round) }),
    );
    expect(requests).toEqual([]);
    await popup.evaluate(async () => {
      const now = Date.now();
      const feed = {
        version: 1,
        updated: now - 100,
        expires: now + 3600000,
        entries: [{ host: "login.fixture.example", category: "phishing" }],
      };
      const result = await chrome.runtime.sendMessage({
        type: "site.import",
        json: JSON.stringify(feed),
      });
      if (!result.current) throw Error("Missing list");
    });
    await check.click();
    await expect(region).toContainText("Exact list match");
    const dashboard = await context.newPage();
    await dashboard.goto(
      worker.url().replace(/background.js$/, "index.html#sites"),
    );
    await expect(dashboard.getByText(/Local import · 1 entries/)).toBeVisible();
    await expect(dashboard.getByText(/Reported false positive/)).toBeVisible();
    await dashboard
      .getByRole("checkbox", { name: "Block listed domains on navigation" })
      .click();
    await expect(
      dashboard.getByRole("checkbox", {
        name: "Block listed domains on navigation",
      }),
    ).toBeChecked();
    await expect
      .poll(() =>
        dashboard.evaluate(
          async () =>
            (await chrome.declarativeNetRequest.getDynamicRules()).length,
        ),
      )
      .toBe(1);
    const other = await context.newPage();
    await expect(other.goto(origin)).rejects.toThrow(/ERR_BLOCKED_BY_CLIENT/);
    await worker.evaluate(() => {
      const dnr = chrome.declarativeNetRequest;
      const update = dnr.updateDynamicRules;
      dnr.updateDynamicRules = new Proxy(update, {
        apply() {
          dnr.updateDynamicRules = update;
          return Promise.reject(new Error("Simulated rules update failure"));
        },
      });
    });
    expect(
      await dashboard.evaluate(() =>
        chrome.runtime.sendMessage({ type: "site.pause", paused: true }),
      ),
    ).toMatchObject({ ok: false });
    expect(
      await dashboard.evaluate(() =>
        chrome.runtime.sendMessage({ type: "site.status" }),
      ),
    ).toMatchObject({ blocking: true, pauseUntil: 0 });
    await expect(other.goto(origin)).rejects.toThrow(/ERR_BLOCKED_BY_CLIENT/);
    await dashboard
      .getByRole("button", { name: "Pause blocking for 15 minutes" })
      .click();
    await expect
      .poll(() =>
        dashboard.evaluate(
          async () =>
            (await chrome.declarativeNetRequest.getDynamicRules()).length,
        ),
      )
      .toBe(0);
    await other.goto(origin);
    await dashboard.getByRole("button", { name: "Resume blocking" }).click();
    await expect
      .poll(() =>
        dashboard.evaluate(
          async () =>
            (await chrome.declarativeNetRequest.getDynamicRules()).length,
        ),
      )
      .toBe(1);
    await dashboard.getByLabel("Exact hostname").fill("LOGIN.fixture.example");
    await dashboard.getByRole("button", { name: "Add exception" }).click();
    await expect
      .poll(() =>
        dashboard.evaluate(
          async () =>
            (await chrome.declarativeNetRequest.getDynamicRules()).length,
        ),
      )
      .toBe(0);
    await other.goto(origin);
    await dashboard
      .getByRole("button", { name: "Clear website data and settings" })
      .click();
    await expect(dashboard.getByText("No threat list installed")).toBeVisible();
    const alarmName = "website-intelligence";
    await dashboard.evaluate(async () => {
      const now = Date.now();
      const imported = await chrome.runtime.sendMessage({
        type: "site.import",
        json: JSON.stringify({
          version: 1,
          updated: now - 100,
          expires: now + 3500,
          entries: [{ host: "login.fixture.example", category: "phishing" }],
        }),
      });
      if (!imported.current) throw Error("Missing expiring list");
      const enabled = await chrome.runtime.sendMessage({
        type: "site.settings",
        threshold: 41,
        blocking: true,
        automatic: false,
        trusted: [],
      });
      if (!enabled.blocking) throw Error("Blocking not enabled");
    });
    expect(
      await dashboard.evaluate((name) => chrome.alarms.get(name), alarmName),
    ).toBeTruthy();
    expect(
      await dashboard.evaluate(
        async () =>
          (await chrome.declarativeNetRequest.getDynamicRules()).length,
      ),
    ).toBe(1);
    await expect
      .poll(
        () =>
          dashboard.evaluate(
            async () =>
              (await chrome.declarativeNetRequest.getDynamicRules()).length,
          ),
        { timeout: 40000 },
      )
      .toBe(0);
    expect(
      await dashboard.evaluate((name) => chrome.alarms.get(name), alarmName),
    ).toBeUndefined();
    const keys = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    const key = keys.publicKey
      .export({ type: "spki", format: "der" })
      .subarray(-65)
      .toString("hex");
    const now = Date.now();
    const data = JSON.stringify({
      version: 1,
      updated: now,
      expires: now + 3600000,
      entries: [{ host: "signed.fixture.example", category: "scam" }],
    });
    const envelope = {
      data,
      digest: createHash("sha256").update(data).digest("hex"),
      signature: sign("sha256", Buffer.from(data), {
        key: keys.privateKey,
        dsaEncoding: "ieee-p1363",
      }).toString("hex"),
    };
    await worker.evaluate(
      ({ endpoint, envelope }) => {
        const original = globalThis.fetch;
        globalThis.fetch = (input, init) =>
          input === endpoint + "/api/v1/reputation"
            ? Promise.resolve(Response.json(envelope))
            : original(input, init);
      },
      { endpoint, envelope },
    );
    const synced = await dashboard.evaluate(
      async ({ endpoint, key }) => {
        await chrome.runtime.sendMessage({ type: "backend.set", endpoint });
        await chrome.runtime.sendMessage({ type: "site.signing", key });
        return chrome.runtime.sendMessage({ type: "site.sync" });
      },
      { endpoint, key },
    );
    expect(synced.current).toMatchObject({
      source: "Signed Render snapshot",
      entries: [{ host: "signed.fixture.example", category: "scam" }],
    });
    const replacement = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    const replacementKey = replacement.publicKey
      .export({ type: "spki", format: "der" })
      .subarray(-65)
      .toString("hex");
    const rotated = await dashboard.evaluate(
      (key) => chrome.runtime.sendMessage({ type: "site.signing", key }),
      replacementKey,
    );
    expect(rotated.signing.key).toBe(replacementKey);
    expect(rotated.current?.source).toBe("Local import");

    const withdrawnAt = Date.now();
    const withdrawal = JSON.stringify({
      version: 1,
      updated: withdrawnAt,
      expires: withdrawnAt + 3600000,
      entries: [],
    });
    await worker.evaluate(
      ({ endpoint, envelope }) => {
        const original = globalThis.fetch;
        globalThis.fetch = (input, init) =>
          input === endpoint + "/api/v1/reputation"
            ? Promise.resolve(Response.json(envelope))
            : original(input, init);
      },
      {
        endpoint,
        envelope: {
          data: withdrawal,
          digest: createHash("sha256").update(withdrawal).digest("hex"),
          signature: sign("sha256", Buffer.from(withdrawal), {
            key: replacement.privateKey,
            dsaEncoding: "ieee-p1363",
          }).toString("hex"),
        },
      },
    );
    const withdrawn = await dashboard.evaluate(() =>
      chrome.runtime.sendMessage({ type: "site.sync" }),
    );
    expect(withdrawn.current).toMatchObject({
      source: "Signed Render snapshot",
      entries: [],
    });
    const disconnected = await dashboard.evaluate(() =>
      chrome.runtime.sendMessage({ type: "site.signing", key: null }),
    );
    expect(disconnected.signing).toBeUndefined();
    expect(disconnected.current?.source).toBe("Local import");
    // A pending download must not block local requests or survive revocation.
    await worker.evaluate(
      ({ endpoint, envelope }) => {
        const original = globalThis.fetch;
        globalThis.fetch = (input, init) => {
          if (input !== endpoint + "/api/v1/reputation")
            return original(input, init);
          return new Promise<Response>((resolve) => {
            Reflect.set(globalThis, "finishDownload", () =>
              resolve(Response.json(envelope)),
            );
          });
        };
      },
      { endpoint, envelope },
    );
    await dashboard.evaluate(async (key) => {
      await chrome.runtime.sendMessage({ type: "site.signing", key });
      Reflect.set(
        window,
        "pendingSync",
        chrome.runtime.sendMessage({ type: "site.sync" }),
      );
    }, key);
    await expect
      .poll(() =>
        worker.evaluate(() => Reflect.has(globalThis, "finishDownload")),
      )
      .toBe(true);
    const local = await dashboard.evaluate(() =>
      chrome.runtime.sendMessage({ type: "site.status" }),
    );
    expect(local.current?.source).toBe("Local import");
    await dashboard.evaluate(() =>
      chrome.runtime.sendMessage({ type: "site.signing", key: null }),
    );
    await worker.evaluate(() => Reflect.get(globalThis, "finishDownload")());
    expect(
      await dashboard.evaluate(() => Reflect.get(window, "pendingSync")),
    ).toEqual({ ok: false });
    const after = await dashboard.evaluate(() =>
      chrome.runtime.sendMessage({ type: "site.status" }),
    );
    expect(after.current?.source).toBe("Local import");
    expect(
      await popup.evaluate(() =>
        chrome.runtime.sendMessage({ type: "audit.list" }),
      ),
    ).toEqual([]);
    // Simulate a shutdown after the stored block setting was cleared but a
    // managed rule was still installed in the disposable browser profile.
    await dashboard.evaluate(async () => {
      const state = await chrome.runtime.sendMessage({ type: "site.clear" });
      if (state.blocking) throw Error("Website data remained active");
      await chrome.declarativeNetRequest.updateDynamicRules({
        addRules: [
          {
            id: 12000,
            priority: 1,
            action: { type: chrome.declarativeNetRequest.RuleActionType.BLOCK },
            condition: { urlFilter: "||login.fixture.example^" },
          },
        ],
      });
    });
    const dashboardUrl = dashboard.url();
    await context.close();
    context = await launchExtension(profile, extension);
    await context.route(/^https?:\/\//u, (route) => route.abort());
    await context.setOffline(true);
    const reopened = await context.newPage();
    await reopened.goto(dashboardUrl);
    await expect
      .poll(() =>
        reopened.evaluate(() => chrome.declarativeNetRequest.getDynamicRules()),
      )
      .toHaveLength(0);
  } finally {
    await context.close();
  }
});
