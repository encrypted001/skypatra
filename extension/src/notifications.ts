import { getPreferences } from "./storage/preferences";
import { webext } from "./webext";

const messages = {
  listed:
    "A website matched your local threat list. Check the evidence before continuing.",
  warning:
    "Suspicious website indicators detected. Review the page before entering information.",
  status: "Automatic composer inspection is off.",
  update:
    "The threat list could not be refreshed. Check Website intelligence for its status.",
};
type Notice = keyof typeof messages;
let pending = Promise.resolve();

export function notify(kind: Notice, enabled = false) {
  pending = pending
    .then(async () => {
      const { ui } = await getPreferences();
      if (
        kind === "status" || kind === "update"
          ? !ui.serviceNotifications
          : !ui.securityNotifications
      )
        return;
      if (
        !(await webext.permissions.contains({ permissions: ["notifications"] }))
      )
        return;
      const session = webext.storage.session;
      const now = Date.now();
      const { lastNotice } = await session.get("lastNotice");
      if (typeof lastNotice === "number" && now - lastNotice < 60000) return;
      await session.set({ lastNotice: now });
      await chrome.notifications.create("skypatra-security", {
        type: "basic",
        title: "SkyPatra AI",
        iconUrl: webext.runtime.getURL("icons/128.png"),
        message:
          kind === "status" && enabled
            ? "Automatic composer inspection is on."
            : messages[kind],
        silent: true,
      });
    })
    .catch(() => {});
  return pending;
}
