# Phase 2 · Manual side panel

Windows · 2026-12-19 16:49 UTC · Node 24.12.0 · Playwright 1.66.1 · Chrome for Testing 161.0.8219.4, headless Chromium channel. Run `npm.cmd test` in `extension/` as described in the [README](../README.md). The test builds version 0.2.0 and loads that directory in a temporary persistent profile per [Playwright's extension guide](https://playwright.dev/docs/chrome-extensions).

The production JavaScript SHA-256 was `B8A5D6942C72E71089755760F341ECE33C8C1B2865EE8A52D1D107EABD1A6703`. Screenshots of synthetic data are regenerated under `extension/test-output/` as start, inputs, preview, draft and narrow PNGs.

## Observations

- Passed TypeScript and Vite production build. Vite warned about Lucide's React client directives. The icons rendered in this client-only build.
- Verified only `sidePanel` permission, no host access, worker discovery and toolbar behavior setting. Opened a native panel via the API and observed its `SIDE_PANEL` runtime context with the expected document URL.
- Exercised the packaged extension page offline at 360 px. Tested required fields, non-web URL rejection, keyboard submit, empty inputs, invalid timestamp, oversized text, duplicate names, note recovery, Dockerfile removal, SVG decoding, source inclusion, editing, reload and downloaded Markdown equality. No HTTP requests or uncaught page errors observed during the journey.
- Checked cancellation before draft replacement, stale-window warning and reload, confirmed clearing, simulated storage quota failure and recovery. Checked draft overflow at 280 px. The storage event guard detects observed changes, but cannot guarantee atomic simultaneous edits.
- Reran `py -B tests/test_docker_feasibility.py -v` from the root. All five tests passed. This remains a separate simulation of persistence and publication.

## Failures and limits

The initial harness lacked Playwright and a build. The first browser run timed out when matching a populated textarea by wrapping label text. Switching to accessible textbox names fixed the test. A file URL preview was blank. Load the unpacked build through Chrome.

The extension checker initially rejected missing description and absolute asset paths. Both were fixed. Its remaining dynamic-code check still reports failure. Its case-insensitive Function pattern matched 250 lowercase anonymous function declarations/expressions in the bundled JavaScript. No uppercase Function constructor or eval calls matched. The package uses local scripts and restricts network connections via CSP.

The scripted editing journey used the extension URL in a tab. Manual toolbar clicks, panel docking, closing and reopening across browser restarts, screen-reader use, browser zoom and Chrome 116 remain unverified. Try the README journey in installed Chrome, switch tabs, close and reopen the panel and compare the exported draft. Only one global session is supported. There is no page injection, backend, login, provider or publication in this build.
