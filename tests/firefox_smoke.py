"""Run the production Firefox extension in a temporary, network-isolated profile."""

import json
import os
from pathlib import Path
import socket
import subprocess
import time
from urllib.request import ProxyHandler, Request, build_opener
from urllib.error import HTTPError


ADDON = "skypatra@skypatra.ai"
UUID = "01234567-89ab-4cde-8fab-0123456789ab"
EXTENSION = f"moz-extension://{UUID}"
VERSION = json.loads(Path("extension/public/manifest.json").read_text(encoding="utf-8"))["version"]
ARCHIVE = Path(f"releases/skypatra-{VERSION}-firefox.zip").resolve()


def poll(check, seconds=12):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        result = check()
        if result:
            return result
        time.sleep(0.1)
    raise AssertionError("Firefox smoke step timed out")


def run():
    assert ARCHIVE.is_file(), "Run npm run build:all and npm run package:browsers first"
    opener = build_opener(ProxyHandler({}))
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    base = f"http://127.0.0.1:{port}"
    driver = subprocess.Popen(
        [os.environ.get("SKYPATRA_GECKODRIVER", "geckodriver"), "--port", str(port)],
        stdout=subprocess.DEVNULL,
    )

    def request(path, method="GET", value=None):
        body = None if value is None else json.dumps(value).encode()
        try:
            with opener.open(Request(base + path, body, {"Content-Type": "application/json"}, method=method), timeout=45) as response:
                return json.load(response)["value"]
        except HTTPError as error:
            detail = json.load(error)["value"]
            raise RuntimeError(f"{method} {path}: {detail['message']}") from error

    def ready():
        try:
            return request("/status")["ready"]
        except OSError:
            return False

    session = None
    try:
        poll(ready)
        launch = time.perf_counter()
        options = {
            "args": ["-headless"],
            "prefs": {
                "extensions.webextensions.uuids": json.dumps({ADDON: UUID}),
                "network.proxy.type": 1,
                "network.proxy.http": "127.0.0.1",
                "network.proxy.http_port": 9,
                "network.proxy.ssl": "127.0.0.1",
                "network.proxy.ssl_port": 9,
                "browser.startup.page": 0,
                "browser.startup.homepage": "about:blank",
            },
        }
        if binary := os.getenv("SKYPATRA_FIREFOX"):
            options["binary"] = binary
        started = request("/session", "POST", {"capabilities": {"alwaysMatch": {
            "browserName": "firefox", "pageLoadStrategy": "none", "moz:firefoxOptions": options,
        }}})
        startup_ms = round((time.perf_counter() - launch) * 1000, 1)
        session = "/session/" + started["sessionId"]

        def command(path, value):
            return request(session + path, "POST", value)

        def js(script, *args, asynchronous=False):
            path = "/execute/async" if asynchronous else "/execute/sync"
            return command(path, {"script": script, "args": args})

        def message(data):
            result = js(
                """const [message, reply] = arguments;
                browser.runtime.sendMessage(message).then(reply, () => reply({ failed: true }));""",
                data, asynchronous=True,
            )
            assert result and not result.get("failed"), f"Background did not answer {data['type']}"
            return result

        assert command("/moz/addon/install", {"path": str(ARCHIVE), "temporary": True}) == ADDON
        dashboard = time.perf_counter()
        command("/url", {"url": EXTENSION + "/index.html#inspection"})
        poll(lambda: js("return !!document.querySelector('textarea')"))
        dashboard_ms = round((time.perf_counter() - dashboard) * 1000, 1)
        initial = message({"type": "preferences.get"})
        assert initial["mode"] == "balanced"
        assert initial["browser"]["automatic"] is False
        assert js(
            """const done = arguments[0]; Promise.all([
              browser.permissions.getAll(), browser.scripting.getRegisteredContentScripts()
            ]).then(([permissions, scripts]) => done([permissions.origins ?? [], scripts]));""",
            asynchronous=True,
        ) == [[], []]
        assert message({"type": "preferences.audit", "enabled": True})["auditEnabled"] is True
        assert message({"type": "preferences.mode", "mode": "strict"})["mode"] == "strict"
        storage = js(
            "const done = arguments[0]; browser.storage.local.get('preferences').then(done);",
            asynchronous=True,
        )
        assert type(storage["preferences"]) is str, "Settings must remain in extension-origin IndexedDB"

        sample = "password=Testing-Only-Local-Fixture47 contact@fixture.example"
        js(
            """const input = document.querySelector('textarea');
            Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(input, arguments[0]);
            input.dispatchEvent(new Event('input', { bubbles: true }));""",
            sample,
        )
        scan = time.perf_counter()
        js("""[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Inspect text').click();""")
        poll(lambda: js("""return [...document.querySelectorAll('textarea')].some(
          (node) => node.value.includes('[REDACTED_PASSWORD]')
        );"""))
        scan_ms = round((time.perf_counter() - scan) * 1000, 1)
        audit = js(
            "const done = arguments[0]; browser.runtime.sendMessage({type:'audit.list'}).then(done);",
            asynchronous=True,
        )
        assert audit and sample not in json.dumps(audit)
        exported = message({"type": "preferences.export"})
        assert exported["format"] == "skypatra-settings" and exported["mode"] == "strict"
        assert "backend" not in exported and "auditEnabled" not in exported
        request(session + "/refresh", "POST", {})
        assert message({"type": "preferences.get"})["mode"] == "strict"
        command("/url", {"url": EXTENSION + "/popup.html"})
        poll(lambda: js("return !!document.querySelector('textarea')"))
        assert js("return document.documentElement.scrollWidth <= window.innerWidth")
        print(json.dumps({
            "browser": "Firefox", "version": started["capabilities"]["browserVersion"],
            "headlessSessionStartupMs": startup_ms, "dashboardReadyMs": dashboard_ms,
            "inspectionReadyMs": scan_ms, "productionExtensionSmoke": "passed",
        }))
    finally:
        try:
            if session:
                request(session, "DELETE")
        finally:
            driver.terminate()
            driver.wait(timeout=10)


if __name__ == "__main__":
    run()
