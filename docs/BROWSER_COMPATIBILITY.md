# Browser compatibility

Skypatra.ai 0.14.0 has five unpacked builds and unsigned candidate archives. The desktop targets share the inspection engine. Optional navigation blocking is available in the Chromium builds. [Firefox permission support](https://bugzilla.mozilla.org/show_bug.cgi?id=1827855)

| Browser         | Minimum manifest target | Installation guide             |
| --------------- | ----------------------- | ------------------------------ |
| Google Chrome   | Chrome 120              | [Chrome](browsers/CHROME.md)   |
| Microsoft Edge  | Chromium 120            | [Edge](browsers/EDGE.md)       |
| Brave           | Chromium 120            | [Brave](browsers/BRAVE.md)     |
| Mozilla Firefox | Firefox 153             | [Firefox](browsers/FIREFOX.md) |
| Opera           | Chromium 120            | [Opera](browsers/OPERA.md)     |

Firefox 153 provides the document identity used to bind audit outcome receipts to the originating page. Chromium targets use a module service worker. Firefox uses an event page. The manifest minima are build requirements. See the [Phase 14 test results](../PHASE_14_REPORT.md) and [current implementation evidence](../IMPLEMENTATION_PROGRESS.md) for verified browser versions.

The browser can display separate permission prompts for each optional HTTPS site. Once permission is granted, reload the site and check the extension's protection status. For reliable manual use, inspect before pasting or uploading text. See the [provider matrix](AI_PLATFORM_COMPATIBILITY.md).

In earlier testing, installed Chrome 159, Edge 159, Brave 1.101 and Firefox 162 passed the production smoke checks. Chrome, Edge and Brave also passed the controlled composer harness. The Opera archive passed build and package checks. Opera installation, popup operation, offline scanning and restart persistence still need a verified runtime.
