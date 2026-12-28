import { resolveWebsite, type WebsiteProvider } from "./catalog";

export type Editor = HTMLElement;
export type Composer = {
  editor: Editor;
  send: HTMLElement | null;
  enter: boolean;
};
export type AdapterHealth =
  "active" | "warning" | "unavailable" | "unsupported";

type AdapterSelectors = {
  editor: string;
  container: string;
  send: string;
};
export interface ProviderAdapter {
  readonly id: WebsiteProvider;
  findComposer(document: Document): Composer | undefined;
  health(document: Document): AdapterHealth;
  intent(composer: Composer, event: Event): boolean;
}

const login =
  'input[type="password"], input[autocomplete~="username"], input[autocomplete~="current-password"], input[autocomplete~="new-password"], input[autocomplete~="one-time-code"]';
const excluded =
  '[hidden], [inert], [aria-hidden="true"], [role="dialog"], [aria-modal="true"], nav';

function visible(element: HTMLElement) {
  return (
    !element.closest(excluded) &&
    element.getClientRects().length > 0 &&
    element.ownerDocument.defaultView?.getComputedStyle(element).visibility ===
      "visible"
  );
}
function usable(element: HTMLElement) {
  return (
    visible(element) &&
    !element.matches(':disabled, [aria-disabled="true"], [disabled]')
  );
}

function createAdapter(
  id: WebsiteProvider,
  selectors: AdapterSelectors,
): ProviderAdapter {
  function findComposer(document: Document): Composer | undefined {
    const site = resolveWebsite(document.URL);
    if (!site?.supportedPage || site.id !== id) return;
    let composer: Composer | undefined;
    for (const editor of document.querySelectorAll<Editor>(selectors.editor)) {
      if (
        !usable(editor) ||
        (editor instanceof HTMLTextAreaElement && editor.readOnly)
      )
        continue;
      if (
        editor instanceof HTMLInputElement &&
        (editor.type !== "text" ||
          editor.readOnly ||
          /password|username|one-time-code/i.test(
            editor.autocomplete + " " + editor.name,
          ))
      )
        continue;
      if (
        !(editor instanceof HTMLInputElement) &&
        !(editor instanceof HTMLTextAreaElement) &&
        (!editor.isContentEditable || editor.parentElement?.isContentEditable)
      )
        continue;
      const container = editor.closest(selectors.container);
      if (
        !container ||
        container.querySelector(login) ||
        editor.closest("form")?.querySelector(login)
      )
        continue;
      if (composer) return;
      const controls = [
        ...container.querySelectorAll<HTMLElement>(selectors.send),
      ].filter(visible);
      const send = controls.length === 1 ? controls[0]! : null;
      const shortcut =
        send?.getAttribute("aria-keyshortcuts") ??
        editor.getAttribute("aria-keyshortcuts") ??
        "";
      composer = {
        editor,
        send,
        enter: !!send && shortcut.split(/\s+/u).includes("Enter"),
      };
    }
    return composer;
  }

  return {
    id,
    findComposer,
    health(document) {
      if (!resolveWebsite(document.URL)?.supportedPage) return "unsupported";
      const composer = findComposer(document);
      if (!composer) return "unavailable";
      return composer.send ? "active" : "warning";
    },
    intent({ editor, send, enter }, event) {
      if (
        !event.isTrusted ||
        !event.cancelable ||
        event.defaultPrevented ||
        !send ||
        !usable(send)
      )
        return false;
      const target = event.target;
      if (!(target instanceof Node)) return false;
      if (event instanceof MouseEvent && event.type === "click") {
        return (
          event.button === 0 &&
          !event.altKey &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.shiftKey &&
          send.contains(target)
        );
      }
      return (
        enter &&
        event instanceof KeyboardEvent &&
        event.type === "keydown" &&
        event.key === "Enter" &&
        !event.isComposing &&
        event.keyCode !== 229 &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey &&
        editor.contains(target)
      );
    },
  };
}

const generic: AdapterSelectors = {
  editor:
    'textarea[aria-label], input[type="text"][aria-label], [contenteditable="true"][role="textbox"][aria-label], textarea[placeholder], [contenteditable="true"][role="textbox"][aria-placeholder]',
  container:
    'form, [role="form"], fieldset, [data-testid="composer"], [data-testid="chat-composer"]',
  send: 'button:is([aria-label="Send" i], [aria-label="Send message" i], [aria-label="Send prompt" i], [title="Send" i])',
};

function semanticAdapter(id: WebsiteProvider): ProviderAdapter {
  const adapter = createAdapter(id, generic);
  function findComposer(document: Document) {
    const composer = adapter.findComposer(document);
    const label =
      composer?.editor.getAttribute("aria-label") ??
      composer?.editor.getAttribute("placeholder") ??
      composer?.editor.getAttribute("aria-placeholder") ??
      "";
    if (
      !/^(?:ask\b|(?:send|write|type) (?:a |your )?(?:message|prompt)\b|(?:your )?message\b|chat with\b)/i.test(
        label.trim(),
      )
    )
      return;
    return composer;
  }
  return {
    ...adapter,
    findComposer,
    health(document) {
      if (!resolveWebsite(document.URL)?.supportedPage) return "unsupported";
      const composer = findComposer(document);
      return composer ? (composer.send ? "active" : "warning") : "unavailable";
    },
  };
}

export const adapters = {
  chatgpt: createAdapter("chatgpt", {
    editor:
      '#prompt-textarea:is(textarea, [contenteditable="true"]), textarea[data-testid="prompt-textarea"], input[type="text"][data-testid="prompt-textarea"]',
    container: 'form, [data-type="unified-composer"], [data-testid="composer"]',
    send: 'button[data-testid="send-button"], button#composer-submit-button[aria-label="Send prompt"], button[aria-label="Send message"]',
  }),
  claude: createAdapter("claude", {
    editor:
      '[contenteditable="true"].ProseMirror, [contenteditable="true"][data-testid="chat-input"], textarea[data-testid="chat-input"]',
    container: 'form, fieldset, [data-testid="chat-composer"]',
    send: 'button[aria-label="Send message"], button[data-testid="send-message"], button[aria-label="Send Message"]',
  }),
  gemini: createAdapter("gemini", {
    editor:
      'rich-textarea [contenteditable="true"].ql-editor, rich-textarea [contenteditable="true"][role="textbox"], textarea[data-testid="prompt-input"]',
    container:
      '.text-input-field, fieldset.input-area-fieldset, input-area, chat-input, form, [data-testid="chat-input"]',
    send: 'button.send-button[aria-label="Send message"], button[aria-label="Send message"], button[data-testid="send-button"]',
  }),
  deepseek: createAdapter("deepseek", {
    editor: 'textarea#chat-input, textarea[data-testid="chat-input"]',
    container: 'form, [data-testid="chat-composer"], [class*="chat-input"]',
    send: 'button[aria-label="Send"], button[aria-label="Send message"], [role="button"][data-testid="send-button"]',
  }),
  copilot: createAdapter("copilot", {
    editor:
      'textarea#userInput, textarea[data-testid="composer-input"], input[type="text"][data-testid="composer-input"], [contenteditable="true"][data-testid="composer-input"], textarea[aria-label="Message Copilot" i], [contenteditable="true"][role="textbox"][aria-label="Message Copilot" i]',
    container: 'form, [data-testid="composer"], [data-testid="chat-composer"]',
    send: 'button[aria-label="Send message"], button[data-testid="send-button"], button[title="Send"]',
  }),
  perplexity: semanticAdapter("perplexity"),
  grok: semanticAdapter("grok"),
  poe: semanticAdapter("poe"),
  m365copilot: semanticAdapter("m365copilot"),
  custom: semanticAdapter("custom"),
} satisfies Record<WebsiteProvider, ProviderAdapter>;

export function readEditor(editor: Editor, limit: number): string | undefined {
  if (
    editor instanceof HTMLTextAreaElement ||
    editor instanceof HTMLInputElement
  )
    return editor.value.length <= limit ? editor.value : undefined;
  // Bound the traversal before asking Chrome to resolve layout-sensitive line breaks.
  const walker = editor.ownerDocument.createTreeWalker(
    editor,
    NodeFilter.SHOW_ALL,
  );
  let size = 0;
  let nodes = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    size +=
      node.nodeType === Node.TEXT_NODE ? (node.nodeValue?.length ?? 0) : 0;
    if (size > limit || ++nodes > 4096) return;
  }
  const value = editor.innerText;
  return value.length <= limit ? value : undefined;
}

export function replaceEditor(editor: Editor, text: string) {
  if (
    editor instanceof HTMLTextAreaElement ||
    editor instanceof HTMLInputElement
  ) {
    Object.getOwnPropertyDescriptor(
      editor instanceof HTMLInputElement
        ? HTMLInputElement.prototype
        : HTMLTextAreaElement.prototype,
      "value",
    )?.set?.call(editor, text);
  } else {
    // The element setter constructs text and line breaks without parsing markup.
    editor.innerText = text;
  }
  editor.dispatchEvent(
    new InputEvent("input", {
      bubbles: true,
      composed: true,
      inputType: "insertReplacementText",
      data: null,
    }),
  );
}
