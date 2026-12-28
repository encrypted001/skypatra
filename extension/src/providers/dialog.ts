import { providerName, type WebsiteProvider } from "./catalog";
import type { ScanReply } from "./protocol";

const sheet = new CSSStyleSheet();
sheet.replaceSync(`
  :host { all: initial; color-scheme: dark; }
  dialog {
    box-sizing: border-box; position: fixed; inset: 0; width: min(38rem, calc(100vw - 2rem));
    max-height: calc(100svh - 2rem); margin: auto; padding: clamp(1rem, 4vw, 1.6rem);
    overflow: auto; border: 1px solid #284257; border-radius: 16px; background: #0B1324;
    color: #f0f6fc; box-shadow: 0 18px 75px #020713b5; font: 15px/1.55 system-ui, sans-serif;
  }
  dialog::backdrop { background: #060c19b0; }
  header { border-bottom: 1px solid #284257; }
  h2 { font-size: 1.42rem; margin: .25rem 0 .6rem; }
  p { margin: .4rem 0 .8rem; }
  small { color: #9dd9e0; }
  ul { list-style: none; padding: 0; }
  li { border: 1px solid #284257; border-radius: 9px; padding: .62rem .8rem; margin: .55rem 0; }
  .severity { font-weight: 650; text-transform: uppercase; }
  .low, .none { color: #22c55e; } .medium { color: #f59e0b; }
  .high, .critical { color: #ff7777; }
  code { color: #a5b8cc; overflow-wrap: anywhere; }
  footer { display: flex; flex-wrap: wrap; gap: .55rem; padding-top: .55rem; }
  button { border: 1px solid #46627a; background: #15253a; color: #f0f6fc;
    border-radius: 8px; padding: .55rem .8rem; font: 650 14px/1.4 system-ui, sans-serif; cursor: pointer; }
  button.primary { color: #0b1324; border-color: #00d9f5; background: #00d9f5; }
  button:focus-visible { outline: 2px solid #00d9f5; outline-offset: 3px; }
`);

function element<K extends keyof HTMLElementTagNameMap>(
  name: K,
  text?: string,
) {
  const node = document.createElement(name);
  if (text !== undefined) node.textContent = text;
  return node;
}

export function protectionDialog(
  provider: WebsiteProvider,
  cancel: () => void,
) {
  const host = document.createElement("div");
  const shadow = host.attachShadow({ mode: "closed" });
  shadow.adoptedStyleSheets = [sheet];
  const dialog = element("dialog");
  const heading = element("h2");
  heading.id = "aegrix-browser-title";
  dialog.setAttribute("aria-labelledby", heading.id);
  const summary = element("p");
  summary.id = "aegrix-browser-description";
  dialog.setAttribute("aria-describedby", summary.id);
  summary.setAttribute("role", "status");
  const header = element("header");
  header.append(
    element("small", `Skypatra.ai · ${providerName(provider)}`),
    heading,
  );
  const findings = element("ul");
  const footer = element("footer");
  dialog.append(header, summary, findings, footer);
  shadow.append(dialog);
  document.documentElement.append(host);

  function button(label: string, run: () => void, primary = false) {
    const control = element("button", label);
    control.type = "button";
    if (primary) control.className = "primary";
    control.addEventListener("click", (event) => {
      if (event.isTrusted && dialog.open) run();
    });
    footer.append(control);
    return control;
  }

  function show(
    title: string,
    text: string,
    result?: ScanReply,
    choices: readonly { label: string; run: () => void }[] = [],
  ) {
    heading.textContent = title;
    summary.textContent = text;
    findings.replaceChildren();
    if (result) {
      for (const card of result.cards) {
        const row = element("li");
        const label = element("strong", card.category);
        const severity = element("span", ` · ${card.severity}`);
        severity.className = `severity ${card.severity}`;
        row.append(
          label,
          severity,
          element("p", card.explanation),
          element("p", card.advice),
          element("code", `${card.rule} ${card.evidence}`),
        );
        findings.append(row);
      }
    }
    footer.replaceChildren();
    const safe = button("Cancel submission", cancel);
    for (const { label, run } of choices)
      button(label, run, label !== "Review original prompt");
    if (!dialog.open) dialog.showModal();
    safe.focus();
  }

  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    if (event.isTrusted) cancel();
  });
  return {
    show,
    close() {
      dialog.close();
      host.remove();
    },
  };
}

export function monitorWarning(message: string) {
  const host = document.createElement("div");
  const shadow = host.attachShadow({ mode: "closed" });
  const notice = element("p", "Skypatra.ai · " + message);
  notice.setAttribute("role", "status");
  notice.style.cssText =
    "position:fixed;bottom:1rem;right:1rem;z-index:2147483647;pointer-events:none;max-width:min(28rem,85vw);padding:1rem;border:1px solid #e4ac55;border-radius:12px;background:#0b1324;color:#fff;font:15px/1.5 system-ui";
  shadow.append(notice);
  document.documentElement.append(host);
  const timer = setTimeout(() => host.remove(), 10000);
  return () => {
    clearTimeout(timer);
    host.remove();
  };
}
