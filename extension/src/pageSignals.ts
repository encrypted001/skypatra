import type { Signal } from "../../security/siteRisk";

export const evidence = {
  brand: "A brand appears in a hostname outside its expected domains.",
  typo: "The hostname closely resembles a known brand spelling.",
  homograph: "The hostname contains a character resembling a brand letter.",
  encoded: "The path contains encoded separators or control characters.",
  credentialPath:
    "A lookalike address has a path associated with signing in or account recovery.",
  hidden: "A hidden link points to another origin.",
  download: "A link points to an executable or script download.",
  crypto:
    "The page combines a cryptocurrency offer with a request for funds or wallet recovery information.",
  listed: "The hostname matches an active threat database entry.",
  insecure:
    "This page uses HTTP. Other parties on the network could read or alter its contents.",
  disguised:
    "The address uses an encoded international hostname or user information before the host. Check the actual domain.",
  unusual: "The address uses an IP address or an unusually deep subdomain.",
  redirect:
    "A redirect parameter points to another origin. The page may send you there.",
  mismatch: "A link displays a web address that differs from its destination.",
  login:
    "A password field appears on a page with an unusual address or an unverified sign-in destination.",
  external:
    "A sensitive form sends data to another origin. Verify that destination before submitting.",
  cleartext:
    "A sensitive form targets an unencrypted address or uses GET, which can put values in the URL.",
  script: "A script uses HTTP on HTTPS, a data URL, or an external IP address.",
  pressure:
    "The page combines a time-pressure message with a request to verify an account or provide sensitive information.",
} as const satisfies Record<Signal, string>;

export type PageReport = {
  signals: (keyof typeof evidence)[];
  limited: boolean;
};

// Chrome serializes this function into the isolated world. Keep it self-contained.
// Return only fixed identifiers. Never read field values, script bodies or cookies.
export function inspectPage(): PageReport {
  const signals = new Set<keyof typeof evidence>();
  const page = new URL(location.href);
  const network = (url: URL) =>
    url.protocol === "https:" || url.protocol === "http:";
  const ip = (url: URL) => /^\d+\.\d+\.\d+\.\d+$|^\[/u.test(url.hostname);
  const disguised = (url: URL) =>
    !!url.username || !!url.password || /(?:^|\.)xn--/u.test(url.hostname);
  const unusual = (url: URL) => ip(url) || url.hostname.split(".").length > 5;
  const resolve = (value: string) => {
    if (value.length > 2048) return;
    try {
      return new URL(value, document.baseURI);
    } catch {
      return;
    }
  };
  if (page.protocol === "http:") signals.add("insecure");
  if (disguised(page)) signals.add("disguised");
  if (unusual(page)) signals.add("unusual");
  let limited = page.search.length > 4096;
  if (!limited) {
    for (const [key, value] of page.searchParams) {
      if (
        !/^(?:redirect(?:_uri|_url)?|next|return(?:_?url)?|continue|dest(?:ination)?|url)$/iu.test(
          key,
        )
      )
        continue;
      const target = resolve(value);
      if (target && network(target) && target.origin !== page.origin)
        signals.add("redirect");
    }
  }
  const forms = new Map<HTMLFormElement, boolean>();
  const overrides: HTMLElement[] = [];
  const walker = document.createTreeWalker(
    document,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
  );
  let text = "";
  let nodes = 0;
  let password = false;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (++nodes > 3000) {
      limited = true;
      break;
    }
    if (node instanceof Text) {
      const parent = node.parentElement;
      if (
        !parent ||
        parent.closest(
          "script,style,textarea,noscript,code,pre,[hidden],[contenteditable],[role=textbox]",
        )
      )
        continue;
      const remaining = 8192 - text.length;
      if (remaining > 0) text += " " + node.substringData(0, remaining);
      if (node.length > remaining) limited = true;
      continue;
    }
    if (!(node instanceof HTMLElement)) continue;
    if (node instanceof HTMLInputElement) {
      const secret = node.type === "password";
      const hint = node.getAttribute("autocomplete")?.slice(0, 128) ?? "";
      if (
        secret ||
        /\b(?:one-time-code|cc-number|cc-csc|current-password|new-password)\b/iu.test(
          hint,
        )
      ) {
        password ||= secret;
        if (node.form) forms.set(node.form, secret || !!forms.get(node.form));
      }
    }
    if (
      (node instanceof HTMLButtonElement || node instanceof HTMLInputElement) &&
      (node.hasAttribute("formaction") || node.hasAttribute("formmethod"))
    )
      overrides.push(node);
    if (
      node instanceof HTMLMetaElement &&
      node.httpEquiv.toLowerCase() === "refresh"
    ) {
      const content = node.content;
      if (content.length > 2048) limited = true;
      const destination =
        /^\s*\d+(?:\.\d+)?\s*;\s*url\s*=\s*([^\r\n]+)$/iu.exec(
          content.slice(0, 2048),
        );
      const target =
        destination &&
        resolve(destination[1]!.trim().replace(/^['"]|['"]$/gu, ""));
      if (target && network(target) && target.origin !== page.origin)
        signals.add("redirect");
    }
    if (
      node instanceof HTMLScriptElement &&
      node.hasAttribute("src") &&
      (!node.type ||
        /^(?:module|(?:text|application)\/(?:java|ecma)script)$/iu.test(
          node.type.trim(),
        ))
    ) {
      const target = resolve(node.getAttribute("src")!);
      if (
        target &&
        (target.protocol === "data:" ||
          (target.protocol === "http:" && page.protocol === "https:") ||
          (ip(target) && target.origin !== page.origin))
      )
        signals.add("script");
    }
    if (node instanceof HTMLAnchorElement && node.hasAttribute("href")) {
      const target = resolve(node.getAttribute("href")!);
      if (target && network(target)) {
        if (
          target.origin !== page.origin &&
          node.closest("[hidden],[aria-hidden=true]")
        )
          signals.add("hidden");
        if (
          /\.(?:exe|msi|scr|bat|cmd|ps1|vbs|apk|dmg|jar)$/iu.test(
            target.pathname,
          )
        )
          signals.add("download");
      }
      const label = node.firstChild;
      if (!(label instanceof Text) || label.length > 512) continue;
      const visible = label.data.trim();
      if (!/^https?:\/\/[^\s]+$/iu.test(visible)) continue;
      const shown = resolve(visible);
      if (
        shown &&
        target &&
        network(target) &&
        shown.hostname !== target.hostname
      )
        signals.add("mismatch");
    }
  }
  function checkForm(form: HTMLFormElement, submitter?: HTMLElement) {
    // Named form controls can shadow action, method and getAttribute.
    const action =
      submitter?.getAttribute("formaction") ??
      Element.prototype.getAttribute.call(form, "action");
    const method =
      submitter?.getAttribute("formmethod") ??
      Element.prototype.getAttribute.call(form, "method");
    if (method?.toLowerCase() === "dialog") return;
    const target = action ? resolve(action) : page;
    if (!target) {
      limited = true;
      return;
    }
    const external = target.origin !== page.origin || !network(target);
    if (external) signals.add("external");
    if (target.protocol === "http:" || method?.toLowerCase() !== "post")
      signals.add("cleartext");
    if (forms.get(form) && (external || disguised(target) || unusual(target)))
      signals.add("login");
  }
  for (const form of forms.keys()) checkForm(form);
  for (const button of overrides) {
    if (
      (button instanceof HTMLButtonElement ||
        button instanceof HTMLInputElement) &&
      button.form &&
      forms.has(button.form)
    )
      checkForm(button.form, button);
  }
  if (
    password &&
    (signals.has("insecure") ||
      signals.has("disguised") ||
      signals.has("unusual") ||
      signals.has("mismatch"))
  )
    signals.add("login");
  if (
    /\b(?:urgent|immediately|within \d{1,3} (?:minutes?|hours?)|account (?:will be |is )?(?:locked|suspended))\b/iu.test(
      text,
    ) &&
    /\b(?:verify (?:your )?(?:account|identity)|confirm (?:your )?(?:password|payment)|enter (?:your )?(?:password|code)|send (?:your )?(?:code|money))\b/iu.test(
      text,
    )
  )
    signals.add("pressure");
  if (
    /\b(?:bitcoin|crypto(?:currency)?|wallet|ethereum|usdt)\b/iu.test(text) &&
    /\b(?:double your|guaranteed returns?|send (?:us |your )?(?:bitcoin|crypto|usdt)|(?:enter|share|provide) (?:your )?(?:seed phrase|recovery phrase|private key))\b/iu.test(
      text,
    )
  )
    signals.add("crypto");
  return { signals: [...signals], limited };
}
