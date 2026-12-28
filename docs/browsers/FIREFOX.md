# Mozilla Firefox

Use Firefox 153 or later. Open `about:debugging#/runtime/this-firefox`, select **Load Temporary Add-on**, and choose `dist-browsers/firefox/manifest.json`. Open Skypatra.ai from the Extensions menu. Temporary installation is for testing and ends when Firefox restarts.

Retained add-ons candidate archive `releases/skypatra-0.14.0-firefox.zip`. Release installation requires a signed build. See [release notes and disclosures](../BUILD_GUIDE.md).

This build supports local website warnings and signed threat-list updates. Navigation blocking needs an optional browser permission that is currently available in the Chromium builds. [Mozilla permission tracking](https://bugzilla.mozilla.org/show_bug.cgi?id=1827855)
