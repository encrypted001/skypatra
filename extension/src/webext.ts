const platform = () => {
  const scope = globalThis as typeof globalThis & { browser?: typeof chrome };
  return scope.browser?.runtime?.getURL?.("").startsWith("moz-extension://")
    ? scope.browser
    : (scope.chrome ?? scope.browser);
};

// Firefox's browser namespace and Chromium's MV3 APIs both have Promise methods.
// Keep callback replies on runtime listeners, which wait for an explicit true.
export const webext = {
  get runtime() {
    return platform()?.runtime;
  },
  get storage() {
    return platform().storage;
  },
  get tabs() {
    return platform().tabs;
  },
  get permissions() {
    return platform().permissions;
  },
  get alarms() {
    return platform().alarms;
  },
  get scripting() {
    return platform().scripting;
  },
  get action() {
    return platform().action;
  },
};

export function extensionOrigin(url: string) {
  const { protocol, host } = new URL(url);
  return protocol + "//" + host;
}

export const isFirefox = () =>
  webext.runtime?.getURL?.("").startsWith("moz-extension://") ?? false;

export function browserName(userAgent: string) {
  if (isFirefox() || /Firefox\//.test(userAgent)) return "Mozilla Firefox";
  if (/Edg\//.test(userAgent)) return "Microsoft Edge";
  if (/OPR\//.test(userAgent)) return "Opera";
  const brands =
    typeof navigator === "undefined"
      ? undefined
      : (
          navigator as Navigator & {
            userAgentData?: { brands: { brand: string }[] };
          }
        ).userAgentData?.brands;
  if (brands?.some(({ brand }) => brand === "Google Chrome"))
    return "Google Chrome";
  // Brave and Chrome can deliberately present the same user agent.
  return /Chrome\//.test(userAgent) ? "Chromium" : "Unknown browser";
}
