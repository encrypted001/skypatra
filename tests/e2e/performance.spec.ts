import { expect, test } from "@playwright/test";
import { performance } from "node:perf_hooks";
import { resolve } from "node:path";
import { launchExtension } from "./launch-extension";

test("measure cold dashboard and popup readiness offline", async ({
  browserName,
}, testInfo) => {
  expect(browserName).toBe("chromium");
  const started = performance.now();
  const context = await launchExtension(
    testInfo.outputPath("profile"),
    resolve(process.env.SKYPATRA_TEST_BUILD ?? "dist"),
  );
  try {
    await context.route(/^https?:\/\//, (route) => route.abort());
    await context.setOffline(true);
    const worker =
      context.serviceWorkers()[0] ??
      (await context.waitForEvent("serviceworker", { timeout: 15000 }));
    const startupMs = performance.now() - started;
    const base = worker.url().replace(/\/background\.js$/, "");
    const dashboard = context.pages()[0] ?? (await context.newPage());
    const dashboardStart = performance.now();
    await dashboard.goto(base + "/index.html", {
      waitUntil: "domcontentloaded",
    });
    await expect(
      dashboard.getByRole("region", { name: "AI website protection" }),
    ).toBeVisible();
    const dashboardReadyMs = performance.now() - dashboardStart;
    const popup = await context.newPage();
    const popupStart = performance.now();
    await popup.goto(base + "/popup.html", { waitUntil: "domcontentloaded" });
    await expect(
      popup.getByRole("button", { name: "Inspect text" }),
    ).toBeVisible();
    const popupReadyMs = performance.now() - popupStart;
    const heap = async (page: typeof popup) => {
      const client = await context.newCDPSession(page);
      const { usedSize } = await client.send("Runtime.getHeapUsage");
      await client.detach();
      return usedSize;
    };
    const soakMs = Number(process.env.SKYPATRA_TEST_SOAK_MS ?? 0);
    if (process.env.SKYPATRA_TEST_IDLE_CPU === "1") {
      const client = await context.newCDPSession(popup);
      await client.send("Performance.enable");
      const taskDuration = async () => {
        const { metrics } = await client.send("Performance.getMetrics");
        const value = metrics.find((metric) => metric.name === "TaskDuration");
        if (!value) throw new Error("Missing renderer task duration");
        return value.value;
      };
      const before = await taskDuration();
      await new Promise((resolve) => setTimeout(resolve, 15000));
      console.log(
        JSON.stringify({
          idleSampleMs: 15000,
          rendererTaskMs: ((await taskDuration()) - before) * 1000,
        }),
      );
      await client.detach();
    }
    if (soakMs > 0) {
      test.setTimeout(soakMs + 60000);
      const samples = [];
      const soakStart = performance.now();
      for (let elapsed = 0; elapsed <= soakMs; elapsed += 30000) {
        const remaining = elapsed - (performance.now() - soakStart);
        if (remaining > 0)
          await new Promise((resolve) => setTimeout(resolve, remaining));
        const readyStart = performance.now();
        await popup.reload({ waitUntil: "domcontentloaded" });
        await expect(
          popup.getByRole("button", { name: "Inspect text" }),
        ).toBeVisible();
        samples.push({
          elapsed,
          readyMs: Math.round(performance.now() - readyStart),
          heapBytes: await heap(popup),
          dashboardHeapBytes: await heap(dashboard),
        });
      }
      console.log(JSON.stringify({ soakMs, samples }));
    }
    console.log(
      JSON.stringify({
        startupMs,
        dashboardReadyMs,
        popupReadyMs,
        dashboardHeapBytes: await heap(dashboard),
        popupHeapBytes: await heap(popup),
      }),
    );
  } finally {
    await context.close();
  }
});
