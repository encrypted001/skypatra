import { webext } from "../webext";
import { MAX_INPUT_LENGTH } from "../../../security/contracts";
import { adapters, readEditor, replaceEditor, type Composer } from "./adapter";
import { resolveWebsite, type WebsiteProvider } from "./catalog";
import { monitorWarning, protectionDialog } from "./dialog";
import { configReply, scanReply, type ScanReply } from "./protocol";

const extension = globalThis as typeof globalThis & {
  aegrixBrowserInitialized?: boolean;
};
const site = resolveWebsite(location.href);
if (site && !extension.aegrixBrowserInitialized && window === window.top) {
  extension.aegrixBrowserInitialized = true;
  start(site.id);
}

function start(provider: WebsiteProvider) {
  const adapter = adapters[provider];
  type Snapshot = { composer: Composer; text: string; url: string };
  type Operation = {
    snapshot: Snapshot;
    modal: ReturnType<typeof protectionDialog>;
    cancelToken?: string;
  };
  let listeners: AbortController | undefined;
  let operation: Operation | undefined;
  let approval: Snapshot | undefined;
  let attempt: { editor: Composer["editor"]; id: string } | undefined;
  let approvalTimer: ReturnType<typeof setTimeout> | undefined;
  let sendTimer: ReturnType<typeof setTimeout> | undefined;
  let progressTimer: ReturnType<typeof setTimeout> | undefined;
  let locationTimer: ReturnType<typeof setInterval> | undefined;
  let limit = MAX_INPUT_LENGTH;
  let monitor = false;
  let warning: (() => void) | undefined;
  let monitorTimer: ReturnType<typeof setTimeout> | undefined;
  let monitorSequence = 0;
  let generation = 0;
  let dialogUnavailable = false;
  let scanUnavailable = false;
  let pasteTimer: ReturnType<typeof setTimeout> | undefined;
  let pasteId = 0;

  function forget() {
    approval = undefined;
    attempt = undefined;
    clearTimeout(approvalTimer);
  }
  function close(focus = false) {
    const current = operation;
    operation = undefined;
    clearTimeout(sendTimer);
    clearTimeout(progressTimer);
    clearInterval(locationTimer);
    current?.modal.close();
    if (focus && current?.snapshot.composer.editor.isConnected)
      current.snapshot.composer.editor.focus();
  }
  function stillCurrent(snapshot: Snapshot) {
    const current = adapter.findComposer(document);
    return (
      !!listeners &&
      location.href === snapshot.url &&
      current?.editor === snapshot.composer.editor &&
      current.send === snapshot.composer.send &&
      readEditor(snapshot.composer.editor, limit) === snapshot.text
    );
  }
  function useResult(current: Operation, result: ScanReply) {
    if (operation !== current || !stillCurrent(current.snapshot)) {
      if (operation === current) close();
      return;
    }
    clearTimeout(progressTimer);
    const { snapshot, modal } = current;
    scanUnavailable = false;
    current.cancelToken = result.cancelToken;
    const choices = [
      { label: "Review original prompt", run: () => close(true) },
    ];
    function approve() {
      if (operation !== current || !stillCurrent(snapshot)) {
        close(true);
        return;
      }
      approval = snapshot;
      clearTimeout(approvalTimer);
      approvalTimer = setTimeout(() => {
        approval = undefined;
      }, 30_000);
      close(true);
    }
    if (result.replacement !== undefined) {
      choices.push({
        label: "Apply redaction and review",
        run: () => {
          if (operation !== current || !stillCurrent(snapshot)) {
            close(true);
            return;
          }
          const { editor } = snapshot.composer;
          const replacement = result.replacement!;
          forget();
          close(true);
          replaceEditor(editor, replacement);
          // Framework-controlled editors can revert a DOM update. Record only a confirmed write.
          setTimeout(() => {
            if (
              listeners &&
              location.href === snapshot.url &&
              adapter.findComposer(document)?.editor === editor &&
              readEditor(editor, MAX_INPUT_LENGTH) === replacement &&
              result.token
            ) {
              void webext.runtime
                .sendMessage({ type: "browser.redacted", token: result.token })
                .catch(() => {});
            }
          }, 80);
        },
      });
    } else if (result.mode !== "limited" && result.mode !== "redact") {
      const label =
        result.mode === "review"
          ? "Acknowledge review"
          : result.mode === "warn"
            ? "Continue anyway"
            : "Return to send";
      choices.push({ label, run: approve });
    }
    const { score, band, explanation: reason } = result.assessment;
    const risk =
      score +
      "/100 · " +
      band +
      " risk · " +
      result.count +
      " detected " +
      (result.count === 1 ? "item. " : "items. ") +
      reason;
    const explanation =
      result.mode === "redact"
        ? "Apply the redaction, check the updated editor, and use the website’s Send control again."
        : result.mode === "limited"
          ? "The inspection reached a coverage limit. Shorten the prompt or use manual inspection."
          : "Review the findings and use the website’s Send control again to submit.";
    modal.show(
      result.count ? "Review this prompt" : "Inspection complete",
      `${risk} ${explanation}`,
      result,
      choices,
    );
  }

  function inspectPaste(event: ClipboardEvent) {
    if (!event.isTrusted || !(event.target instanceof Node)) return;
    const composer = adapter.findComposer(document);
    if (!composer?.editor.contains(event.target)) return;
    const url = location.href;
    const id = ++pasteId;
    clearTimeout(pasteTimer);
    pasteTimer = setTimeout(async () => {
      if (
        !listeners ||
        location.href !== url ||
        adapter.findComposer(document)?.editor !== composer.editor
      )
        return;
      const text = readEditor(composer.editor, limit);
      if (text === undefined) {
        warning?.();
        warning = monitorWarning(
          "Pasted text exceeds the local inspection limit.",
        );
        return;
      }
      if (!text.trim()) return;
      try {
        const answer = await webext.runtime.sendMessage({
          type: "browser.scan",
          text,
          preview: true,
        });
        if (
          id !== pasteId ||
          location.href !== url ||
          readEditor(composer.editor, limit) !== text
        )
          return;
        const result = scanReply.parse(answer);
        scanUnavailable = false;
        warning?.();
        if (result.mode === "limited")
          warning = monitorWarning(
            "Paste inspection reached its coverage limit.",
          );
        else if (result.count)
          warning = monitorWarning(
            "Pasted text · " +
              result.assessment.score +
              "/100 · " +
              result.assessment.band +
              " risk. " +
              result.assessment.explanation,
          );
      } catch {
        if (id === pasteId) {
          scanUnavailable = true;
          warning?.();
          warning = monitorWarning("Paste inspection unavailable.");
        }
      }
    }, 120);
  }

  function intercept(event: Event) {
    // Ignore unrelated events before querying the composer.
    if (
      !event.isTrusted ||
      event.defaultPrevented ||
      (event instanceof KeyboardEvent && event.key !== "Enter")
    )
      return;
    const target = event.target;
    if (
      event.type === "click" &&
      (!(target instanceof Element) ||
        !target.closest('button, [role="button"]'))
    )
      return;
    const composer = adapter.findComposer(document);
    if (!composer || !adapter.intent(composer, event)) return;
    const text = readEditor(composer.editor, limit);
    if (text !== undefined && !text.trim()) return;
    const snapshot = { composer, text: text ?? "", url: location.href };
    ++pasteId;
    clearTimeout(pasteTimer);
    if (
      approval &&
      !(event instanceof KeyboardEvent && event.repeat) &&
      approval.url === snapshot.url &&
      approval.composer.editor === composer.editor &&
      approval.composer.send === composer.send &&
      text !== undefined &&
      approval.text === text
    ) {
      forget();
      return;
    }
    if (attempt?.editor !== composer.editor)
      attempt = { editor: composer.editor, id: crypto.randomUUID() };
    const attemptId = attempt.id;
    if (monitor) {
      if (event instanceof KeyboardEvent && event.repeat) return;
      const sequence = ++monitorSequence;
      clearTimeout(monitorTimer);
      if (text === undefined) {
        warning?.();
        warning = monitorWarning("Prompt exceeds the local inspection limit.");
        return;
      }
      const current = generation;
      const url = snapshot.url;
      monitorTimer = setTimeout(() => {
        void webext.runtime
          .sendMessage({ type: "browser.scan", text, attempt: attemptId })
          .then((answer: unknown) => {
            if (
              generation !== current ||
              location.href !== url ||
              monitorSequence !== sequence
            )
              return;
            const parsed = scanReply.safeParse(answer);
            warning?.();
            scanUnavailable = !parsed.success;
            if (!parsed.success)
              warning = monitorWarning("Local inspection unavailable.");
            else if (parsed.data.mode === "limited")
              warning = monitorWarning(
                "Local inspection reached its coverage limit.",
              );
            else if (parsed.data.count) {
              const { score, band, explanation } = parsed.data.assessment;
              warning = monitorWarning(
                score + "/100 · " + band + " risk. " + explanation,
              );
            }
          })
          .catch(() => {
            if (
              generation === current &&
              location.href === url &&
              monitorSequence === sequence
            ) {
              scanUnavailable = true;
              warning?.();
              warning = monitorWarning("Local inspection unavailable.");
            }
          });
      }, 120);
      return;
    }
    event.preventDefault();
    if (!event.defaultPrevented) return;
    event.stopImmediatePropagation();
    if (operation || (event instanceof KeyboardEvent && event.repeat)) return;

    try {
      const modal = protectionDialog(provider, () => {
        const token = operation?.cancelToken;
        if (token)
          void webext.runtime
            .sendMessage({ type: "browser.canceled", token })
            .catch(() => {});
        close(true);
      });
      const current = { snapshot, modal };
      operation = current;
      modal.show(
        "Checking prompt",
        "Inspecting locally. Your send action is paused for review.",
      );
      const expires = Date.now() + 90_000;
      locationTimer = setInterval(() => {
        if (
          location.href !== snapshot.url ||
          !composer.editor.isConnected ||
          !composer.send?.isConnected ||
          document.hidden ||
          Date.now() >= expires
        ) {
          forget();
          close();
        }
      }, 250);
      const manual = () => {
        if (text !== undefined) scanUnavailable = true;
        if (operation === current)
          modal.show(
            "Inspection unavailable",
            "The send event was canceled. Shorten the prompt or use manual inspection in Skypatra.ai.",
            undefined,
            [{ label: "Review original prompt", run: () => close(true) }],
          );
      };
      if (text === undefined) {
        manual();
        return;
      }
      let expired = false;
      progressTimer = setTimeout(() => {
        expired = true;
        manual();
      }, 8_000);
      sendTimer = setTimeout(() => {
        if (operation !== current || !stillCurrent(snapshot)) {
          if (operation === current) close();
          return;
        }
        void webext.runtime
          .sendMessage({ type: "browser.scan", text, attempt: attemptId })
          .then(
            (answer: unknown) => {
              if (operation !== current || expired) return;
              clearTimeout(progressTimer);
              const result = scanReply.safeParse(answer);
              if (result.success) useResult(current, result.data);
              else manual();
            },
            () => {
              if (operation !== current || expired) return;
              clearTimeout(progressTimer);
              manual();
            },
          );
      }, 0);
    } catch {
      dialogUnavailable = true;
      disable();
    }
  }

  function disable() {
    ++pasteId;
    clearTimeout(pasteTimer);
    clearTimeout(monitorTimer);
    ++monitorSequence;
    warning?.();
    listeners?.abort();
    listeners = undefined;
    forget();
    close();
  }

  async function refresh() {
    const own = ++generation;
    disable();
    try {
      const answer: unknown = await webext.runtime.sendMessage({
        type: "browser.config",
      });
      const config = configReply.safeParse(answer);
      if (own !== generation || dialogUnavailable) return;
      scanUnavailable = !config.success;
      if (!config.success || !config.data.enabled) return;
      limit = config.data.limit;
      monitor = config.data.monitor;
      listeners = new AbortController();
      const options = { capture: true, signal: listeners.signal };
      if (config.data.paste)
        window.addEventListener("paste", inspectPaste, options);
      window.addEventListener("keydown", intercept, options);
      window.addEventListener("click", intercept, options);
      window.addEventListener(
        "input",
        ({ target }) => {
          if (target === operation?.snapshot.composer.editor) close();
          if (
            target === approval?.composer.editor ||
            target === attempt?.editor
          )
            forget();
        },
        options,
      );
      window.addEventListener(
        "popstate",
        () => {
          forget();
          close();
        },
        options,
      );
      window.addEventListener(
        "hashchange",
        () => {
          forget();
          close();
        },
        options,
      );
      (
        window as Window & { navigation?: EventTarget }
      ).navigation?.addEventListener(
        "navigate",
        () => {
          forget();
          close();
        },
        options,
      );
    } catch {
      if (own === generation) scanUnavailable = true;
    }
  }

  webext.runtime.onMessage.addListener((input: unknown, sender, respond) => {
    if (
      sender.id !== webext.runtime.id ||
      !input ||
      typeof input !== "object" ||
      !("type" in input) ||
      Object.keys(input).length !== 1
    )
      return;
    if (input.type === "browser.invalidate") void refresh();
    if (input.type === "browser.health") {
      const state =
        dialogUnavailable || scanUnavailable
          ? "unavailable"
          : listeners
            ? adapter.health(document)
            : "disabled";
      respond({
        status: state,
        enter: state === "active" && !!adapter.findComposer(document)?.enter,
      });
    }
  });
  window.addEventListener("pagehide", () => {
    generation++;
    disable();
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) void refresh();
  });
  void refresh();
}
