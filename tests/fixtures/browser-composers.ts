import type {
  ProviderId,
  WebsiteProvider,
} from "../../extension/src/providers/catalog";

export const fixturePaths: Record<ProviderId, string> = {
  chatgpt: "/",
  claude: "/new",
  gemini: "/app",
  deepseek: "/",
  copilot: "/chats/synthetic",
  perplexity: "/search/synthetic",
  grok: "/chat/synthetic",
  poe: "/chat/synthetic",
  m365copilot: "/chat",
};

const semanticTextarea =
  '<form><textarea aria-label="Ask Copilot"></textarea><button type="submit" aria-label="Send message" aria-keyshortcuts="Enter">Send fixture</button></form>';
const semanticEditable =
  '<fieldset><div role="textbox" contenteditable="true" aria-label="Ask Copilot"></div><button aria-label="Send message" aria-keyshortcuts="Enter">Send fixture</button></fieldset>';
const layouts: Record<WebsiteProvider, string> = {
  chatgpt:
    '<form><textarea id="prompt-textarea" aria-label="Draft"></textarea><button type="submit" data-testid="send-button" aria-keyshortcuts="Enter">Send fixture</button></form>',
  claude:
    '<fieldset data-testid="chat-composer"><div class="ProseMirror" contenteditable="true" role="textbox" aria-label="Draft"></div><button aria-label="Send message" aria-keyshortcuts="Enter">Send fixture</button></fieldset>',
  gemini:
    '<fieldset class="input-area-fieldset"><div class="text-input-field"><rich-textarea><div class="ql-editor" contenteditable="true" role="textbox" aria-label="Draft"></div></rich-textarea><button class="send-button" aria-label="Send message" aria-keyshortcuts="Enter">Send fixture</button></div></fieldset>',
  deepseek:
    '<form><textarea id="chat-input" aria-label="Draft"></textarea><button type="submit" aria-label="Send" aria-keyshortcuts="Enter">Send fixture</button></form>',
  copilot:
    '<form data-testid="composer"><textarea id="userInput" aria-label="Draft"></textarea><button type="submit" aria-label="Send message" aria-keyshortcuts="Enter">Send fixture</button></form>',
  perplexity: semanticTextarea,
  grok: semanticEditable,
  poe: semanticTextarea,
  m365copilot: semanticEditable,
  custom:
    '<form><input type="text" aria-label="Ask Copilot"><button type="submit" aria-label="Send message">Send fixture</button></form>',
};

export function browserFixture(provider: WebsiteProvider) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Synthetic composer</title></head>
    <body><main><h1>Synthetic composer</h1><div id="root"></div>
    <output id="sends">0</output><button id="single" type="button">Restore editor</button>
    <button id="double" type="button">Add duplicate editor</button>
    <button id="manual" type="button">Remove send control</button>
    <button id="route" type="button">Change route</button>
    <button id="text-field" type="button">Use text field</button>
    <form id="login"><input aria-label="Login password" type="password"><button type="button">Sign in fixture</button></form>
    </main>
    <script>
      const layout = ${JSON.stringify(layouts[provider])};
      const root = document.querySelector('#root');
      const renders = () => { root.innerHTML = layout; };
      renders();
      const sent = [];
      function send() {
        const draft = root.querySelector('[aria-label="Draft"], [aria-label="Ask Copilot"]');
        sent.push(draft instanceof HTMLTextAreaElement || draft instanceof HTMLInputElement ? draft.value : draft.innerText);
        document.querySelector('#sends').value = String(sent.length);
      }
      window.fixtureSends = sent;
      root.addEventListener('submit', (event) => { event.preventDefault(); send(); });
      root.addEventListener('click', (event) => {
        const button = event.target.closest('button');
        if (button && !button.closest('form')) send();
      });
      root.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault(); send();
        }
      });
      document.querySelector('#single').addEventListener('click', renders);
      document.querySelector('#text-field').addEventListener('click', () => {
        const input = document.createElement('input');
        input.type = 'text';
        input.dataset.testid = 'prompt-textarea';
        input.setAttribute('aria-label','Draft');
        root.querySelector('[aria-label="Draft"]').replaceWith(input);
      });
      document.querySelector('#double').addEventListener('click', () => root.insertAdjacentHTML('beforeend', layout));
      document.querySelector('#manual').addEventListener('click', () => root.querySelector('button')?.remove());
      document.querySelector('#route').addEventListener('click', () => {
        history.pushState({}, '', '/account/login');
      });
    </script>
    </body></html>`;
}
