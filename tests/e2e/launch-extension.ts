import { chromium } from "@playwright/test";

export async function launchExtension(profile: string, extension: string) {
  const cdpInstall = process.env.SKYPATRA_TEST_CDP_INSTALL === "1";
  const context = await chromium.launchPersistentContext(profile, {
    channel: "chromium",
    executablePath: process.env.AEGRIX_TEST_CHROMIUM,
    ignoreDefaultArgs: cdpInstall
      ? ["--headless", "--disable-extensions"]
      : ["--headless"],
    args: cdpInstall
      ? ["--headless=new", "--enable-unsafe-extension-debugging"]
      : [
          "--headless=new",
          `--disable-extensions-except=${extension}`,
          `--load-extension=${extension}`,
        ],
  });
  if (!cdpInstall) return context;
  try {
    const browser = context.browser();
    if (!browser) throw new Error("Chrome DevTools session unavailable");
    const session = await browser.newBrowserCDPSession();
    await session.send("Extensions.loadUnpacked", { path: extension });
    await session.detach();
    return context;
  } catch (error) {
    await context.close();
    throw error;
  }
}
