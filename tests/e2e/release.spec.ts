import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { launchExtension } from "./launch-extension";

test("production settings persist across offline browser restart", async ({
  browserName,
}, info) => {
  expect(browserName).toBe("chromium");
  test.setTimeout(60000);
  const profile = info.outputPath("profile");
  const build = resolve(process.env.SKYPATRA_TEST_BUILD ?? "dist");

  for (const restarted of [false, true]) {
    const context = await launchExtension(profile, build);
    try {
      await context.route(/^https?:\/\//, (route) => route.abort());
      await context.setOffline(true);
      const worker =
        context.serviceWorkers()[0] ??
        (await context.waitForEvent("serviceworker"));
      const base = new URL(worker.url());
      const page = context.pages()[0] ?? (await context.newPage());
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(new URL("index.html", base).href);
      await expect(
        page.getByRole("heading", { name: "Security Overview" }),
      ).toBeVisible();

      if (!restarted && process.env.SKYPATRA_STORE_SCREENSHOTS === "1") {
        await expect(
          page.getByRole("region", { name: "AI website protection" }),
        ).toBeVisible();
        const directory = resolve("releases/store-screenshots");
        await mkdir(directory, { recursive: true });
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        await page.screenshot({
          path: resolve(directory, "01-overview.png"),
          animations: "disabled",
        });
        await page
          .getByRole("navigation")
          .getByRole("link", { name: "Live Inspection", exact: true })
          .click();
        await page
          .getByRole("textbox", { name: "Text to inspect" })
          .fill("This is example text. Contact demo@example.com for details.");
        await page.getByRole("button", { name: "Inspect text" }).click();
        await expect(
          page.getByRole("textbox", { name: "Redacted output" }),
        ).toHaveValue(
          "This is example text. Contact [REDACTED_EMAIL] for details.",
        );
        await page.screenshot({
          path: resolve(directory, "02-local-inspection.png"),
          animations: "disabled",
        });
      }

      await page.getByRole("link", { name: "Settings", exact: true }).click();
      const audit = page.getByRole("checkbox", {
        name: "Save local audit history",
      });
      if (!restarted) await audit.click();
      await expect(audit).toBeChecked();
      const popup = await context.newPage();
      await popup.goto(new URL("popup.html", base).href);
      await expect(
        popup.getByRole("button", { name: "Inspect text" }),
      ).toBeVisible();
    } finally {
      await context.close();
    }
  }
});
