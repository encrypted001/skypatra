import { expect, test } from "@playwright/test";
import { resolve } from "node:path";
import { launchExtension } from "./launch-extension";

test("provider denial leaves no grant or injection", async ({
  browserName,
}, info) => {
  expect(browserName).toBe("chromium");
  test.setTimeout(90000);
  const context = await launchExtension(
    info.outputPath("profile"),
    resolve(process.env.SKYPATRA_TEST_BUILD ?? "dist"),
  );
  try {
    await context.route(/^https?:\/\//, (route) => route.abort());
    await context.setOffline(true);
    const worker =
      context.serviceWorkers()[0] ??
      (await context.waitForEvent("serviceworker"));
    const dashboard = context.pages()[0] ?? (await context.newPage());
    await dashboard.goto(new URL("index.html", worker.url()).href);
    const overview = dashboard.getByRole("region", {
      name: "AI website protection",
    });
    const provider = overview
      .locator("li")
      .filter({ hasText: "https://chatgpt.com" })
      .first();
    const grant = provider.getByRole("button", {
      name: "Grant access and enable",
    });
    const state = () =>
      dashboard.evaluate(async () => ({
        granted: await chrome.permissions.contains({
          origins: ["https://chatgpt.com/*"],
        }),
        registered: (await chrome.scripting.getRegisteredContentScripts()).some(
          ({ id }) => id === "aegrix-chatgpt",
        ),
      }));
    await overview
      .getByRole("checkbox", { name: "Automatic website inspection" })
      .click();
    await expect(grant).toBeEnabled();
    // Exercise the real UI denial branch without clicking a system prompt.
    await dashboard.evaluate(() => {
      const request = chrome.permissions.request;
      chrome.permissions.request = (async () => {
        chrome.permissions.request = request;
        return false;
      }) as typeof request;
    });
    await grant.click();
    await expect(overview).toContainText(
      "The browser did not grant access to this website.",
    );
    expect(await state()).toEqual({ granted: false, registered: false });
    await expect(grant).toBeEnabled();
    await dashboard.reload();
    await expect(grant).toBeEnabled();
    expect(await state()).toEqual({ granted: false, registered: false });
  } finally {
    await context.close();
  }
});
