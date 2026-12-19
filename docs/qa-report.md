# Phase 3 · Local library

Windows · 2026-12-19 17:21 UTC · Python 3.12.2 · Chrome for Testing 161.0.8219.4 · 0.3.0. Production JavaScript SHA-256 `6056D540036511AA25AC74187E7B7EE660E8C4013016C8CFB81E1A8FD2E23C70`.

- Eight Python tests passed, including URL identity, schema checks, version conflicts, request boundaries and restart persistence. Dependency check passed. Starlette warns that its current test client will eventually drop httpx support.
- The extension build and offline suite passed. The new Playwright suite loaded the packaged extension page, used the real loopback FastAPI service and a temporary SQLite file, then verified save, outage, Chrome recovery, server restart, diagram restoration, cancelled and approved replacement, and deletion. [Library screenshot](library.png).
- The static checker still flags the case-insensitive Function heuristic (298 lowercase matches). The Lucide build warning remains. No installed-profile permission prompt, real study data, provider or Notion tests.

## Phase 2.1 · Panel refinements

Windows · 2026-12-19 17:13 UTC · Chrome for Testing 161.0.8219.4 · 0.2.1. Production JavaScript SHA-256 `ED3E493D8C6C80AD1F262F08A6EAAB40158BB860A9C771DE900F586E253C7B2E`. From `extension/`, `npm.cmd test` passed after the original build failed the new Preview visibility assertion. The image test was narrowed to the visible thumbnail once the dialog introduced a second image.

- Verified visible actions, horizontal code scrolling, Python highlighting, zoom, Escape and focus return. Checked draft preservation after attachment removal, warning across reload, cancelled export, confirmed regeneration and a later note edit at 280 px. Existing offline checks below passed again.
- A separate native panel probe at 360 × 676 confirmed the synthetic Docker note survived a tab switch and close/reopen. Editing the note and resuming displayed the warning. The editor height was reduced to keep the warning clear of the text. At heights of 480 px or less actions scroll with content to leave room for editing.
- Draft warnings track changes since creation. Reverting an edit manually can still leave a warning. Older saved drafts that differ from generated text are flagged conservatively. No automatic merge occurs.
- Static checker still failed its case-insensitive dynamic-code heuristic. The matching pattern returned 295 lowercase `function(` occurrences. The Lucide build warning and installed-browser limitations below remain.

| Native capture | Native older draft |
| --- | --- |
| ![Capture with persistent preview](panel-review/refined-notes.png) | ![Warning before export](panel-review/refined-warning.png) |

[Attachment preview in the extension tab](panel-review/refined-files.png)

## Phase 2 · Manual side panel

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
