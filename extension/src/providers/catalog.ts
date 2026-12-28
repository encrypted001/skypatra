export const providerIds = [
  "chatgpt",
  "claude",
  "gemini",
  "deepseek",
  "copilot",
  "perplexity",
  "grok",
  "poe",
  "m365copilot",
] as const;
export type ProviderId = (typeof providerIds)[number];
export const auditProviderIds = [...providerIds, "custom"] as const;
export type WebsiteProvider = (typeof auditProviderIds)[number];

export const providers = {
  chatgpt: {
    name: "ChatGPT",
    origin: "https://chatgpt.com",
    match: "https://chatgpt.com/*",
    path: /^\/(?:$|c\/[\w-]+\/?$|g\/g-[\w-]+(?:\/c\/[\w-]+)?\/?$)/,
  },
  claude: {
    name: "Claude",
    origin: "https://claude.ai",
    match: "https://claude.ai/*",
    path: /^\/(?:new|chat\/[\w-]+)\/?$/,
  },
  gemini: {
    name: "Gemini",
    origin: "https://gemini.google.com",
    match: "https://gemini.google.com/*",
    path: /^\/(?:u\/\d+\/)?app(?:\/[\w-]+)?\/?$/,
  },
  deepseek: {
    name: "DeepSeek",
    origin: "https://chat.deepseek.com",
    match: "https://chat.deepseek.com/*",
    path: /^\/(?:$|a\/chat\/s\/[\w-]+\/?$)/,
  },
  copilot: {
    name: "Microsoft Copilot",
    origin: "https://copilot.com",
    match: "https://copilot.com/*",
    path: /^\/(?:$|chats\/[\w-]+\/?$)/,
  },
  perplexity: {
    name: "Perplexity",
    origin: "https://www.perplexity.ai",
    match: "https://www.perplexity.ai/*",
    path: /^\/(?:$|search\/[\w-]+\/?$)/,
  },
  grok: {
    name: "Grok",
    origin: "https://grok.com",
    match: "https://grok.com/*",
    path: /^\/(?:$|chat(?:\/[\w-]+)?\/?$)/,
  },
  poe: {
    name: "Poe",
    origin: "https://poe.com",
    match: "https://poe.com/*",
    path: /^\/(?:$|chat\/[\w-]+\/?$|[\w-]+\/?$)/,
  },
  m365copilot: {
    name: "Microsoft 365 Copilot",
    origin: "https://m365.cloud.microsoft",
    match: "https://m365.cloud.microsoft/*",
    path: /^\/chat(?:\/[\w-]+)?\/?$/,
  },
} as const satisfies Record<
  ProviderId,
  { name: string; origin: string; match: string; path: RegExp }
>;

export function providerFor(url: string | undefined) {
  if (!url) return;
  try {
    const { origin, pathname, username, password } = new URL(url);
    if (username || password) return;
    const id = providerIds.find((id) => providers[id].origin === origin);
    if (id) return { id, supportedPage: providers[id].path.test(pathname) };
  } catch {
    return;
  }
}

export function providerName(id: WebsiteProvider) {
  return id === "custom" ? "Custom website" : providers[id].name;
}

export function resolveWebsite(url: string | undefined) {
  if (!url) return;
  const known = providerFor(url);
  try {
    const { origin, pathname, protocol, username, password } = new URL(url);
    if (protocol !== "https:" || username || password) return;
    const blocked =
      /(?:^|\/)(?:account|accounts|auth|login|log-in|sign-in|signin|signup|sign-up|register|settings|billing|checkout|password)(?:\/|$)/i;
    const id: WebsiteProvider = known?.id ?? "custom";
    return {
      id,
      origin,
      match: origin + "/*",
      supportedPage:
        (known?.supportedPage ?? true) &&
        !blocked.test(decodeURIComponent(pathname)),
    };
  } catch {
    return;
  }
}

export const browserStatuses = {
  active: "Protection active (preview)",
  disabled: "Protection disabled",
  permission: "Permission required",
  unsupported: "Unsupported website",
  warning: "Warning-only mode",
  unavailable: "Adapter unavailable",
} as const;
