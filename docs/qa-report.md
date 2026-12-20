# Phase 4.1 · Disabled text provider integration

## R41-01 cancellation regression

20 December 2026 · Windows · baseline `2132f12` · fix `7bc1c09`. The new [provider tests](../tests/test_provider.py) ran against the unmodified backend first. Both cancellation cases failed on both stacks, for different reasons.

| Environment | Before, explicit cancel and detected disconnect | After |
| --- | --- | --- |
| Project pins · Python 3.12.2, FastAPI 0.168.3, HTTPX 0.29.0, Starlette 1.11.2 | HTTP 499 with empty detail | 499 with fixed detail on both paths |
| Isolated compatibility run · Python 3.12.2, FastAPI 0.141.1, HTTPX 0.28.1, Starlette 0.48.0 | HTTP 502 on both paths | 499 with fixed detail on both paths |

The reviewer used Python 3.12.16. The compatibility run used a temporary import directory for three alternate packages and left the project environment intact. Starlette 0.48.0 looked up the default phrase in HTTPStatus, where 499 raises ValueError. The provider caught that as an upstream failure. Starlette 1.11.2 instead defaults to an empty string. Both sites now supply `Generation cancelled` explicitly.

- A single persistent TestClient kept the original generation connected. A transport-start event gated the concurrent cancel. The acknowledgement was 200 with `cancelled=true`. The original response was 499. The transport finally block ran and the active registry emptied. A new confirmed ID succeeded once and duplicate submission returned 409 without another transport call.
- A controlled request double reported disconnect only after the fake transport started. The handler raised 499 and cleaned up. This checks server behavior separately from the browser abort, which cannot reliably read a response after disconnection.
- Compact UTF-8 input of 8,192 bytes and a total request of 9,000 bytes passed. One additional byte in either case returned 413 before dispatch. Wrong model, empty choices, incomplete finish reason, malformed content and upstream 500 returned sanitized 502.
- From backend, `.venv/Scripts/python.exe -m pip check` passed and `-m unittest discover -s ../tests -v` passed 24/24. The compatibility run of `-m unittest discover -s ../tests -p test_provider.py -v` passed the same 10 provider checks.

- From extension, `npm.cmd ls --depth=0`, `npm.cmd test` and `npm.cmd run test:library` passed. Node 24.12.0 passed 17/17 checks. TypeScript 7.1.2 and Vite 8.4.4 produced the same v0.4.1 bundle and SHA-256 recorded below. Playwright 1.66.1 on Chrome for Testing 161.0.8219.4 passed offline, recovery with full restart, simulation and library at 13:56:13, 13:56:24, 13:56:37 and 13:57:05 UTC. Repeating the packaged library suite on Chrome for Testing 116.0.5845.96 passed at 13:57:36 UTC. Both library runs included explicit browser cancellation, retry, SQLite and Unicode recovery.
- Static checker still exited 1 with 300 lowercase `function(` matches, zero case-sensitive hits and no worker hits. Existing build and test client warnings remain. No UI changes, installed toolbar, zoom, screen reader or live service tests. All provider behavior used synthetic data and injected fake transports.

## Original Phase 4.1 verification

20 December 2026 · Windows · v0.4.1 · baseline `a516f76`. Tested extension tree `313b1fecf18f018a6d9105b1316fb7f29f161f3d`. Both production builds emitted `index-BPs-bAwk.js`, SHA-256 `CBF29238499487EE5FDDEC5207202DF7F0513EED99418739B8B6A2E85F6D0667`. The manifest changed only its version, retaining Chrome 116, CSP, sidePanel and loopback permissions.

## Results

| Directory | Run | Result |
| --- | --- | --- |
| backend | `.venv/Scripts/python.exe -m pip check` and `.venv/Scripts/python.exe -m unittest discover -s ../tests -v` | Dependencies consistent. 20/20 passed, including 6 provider tests. Python 3.12.2, FastAPI 0.168.3, Pydantic 2.14.4, uvicorn 0.58.0. The existing HTTPX 0.29.0 pin moved to runtime requirements. |
| extension | `npm.cmd ls --depth=0` and `npm.cmd test` | Node 24.12.0, TypeScript 7.1.2, Vite 8.4.4. Production build and 17/17 checks passed. Offline, recovery with full restart and simulation passed at 13:37:13, 13:37:23 and 13:37:35 UTC. |
| extension | `npm.cmd run test:library` | Rebuild, temporary SQLite, FastAPI restart, mock provider and recovery passed in Chrome for Testing 161.0.8219.4 at 13:38:00 UTC. |
| extension | Repeat library script against the same dist, overriding Playwright launch with Chrome for Testing 116.0.5845.96 Win64 and `--headless=new` | Passed at 13:38:40 UTC. Both runs used Playwright 1.66.1 with isolated persistent profiles and the packaged extension page. |

## Synthetic evidence

- **P01–P02** [Provider decision](providers.md). Initial tests found no adapter and the old filter blocked “tokenization”. Tests now admit educational examples and block synthetic private markers. Verified exact fixed destination, schema, model and user payload via HTTPX MockTransport, missing configuration, disabled server, denied authorization, duplicate suppression, size limits and server timeout cancellation. No real transport or credential was configured.
- **P03** The default offline journeys observed no HTTP requests. Choosing Groq and reviewing a selection sent nothing. Changing selection invalidated confirmation. Keyboard navigation and review heading focus passed at 280 px. Each confirmed loopback body contained a fresh ID, fixed model, confirmation and just the selected kind and text. No lecture metadata, filename, unrelated input or draft accompanied it.
- **P04** The first browser cancellation left the server busy and retry failed with 409. Explicit ID-only cancellation fixed this on both versions. Tested 503 disabled, 429 with a three-second cooldown, no automatic replay, fresh confirmation, upstream 500 and malformed output both mapped to sanitized 502, cancellation and retry. The queued selection lives only in the active review. Browser storage retains the underlying work.
- **P05** Synthetic Unicode output with research pending survived explicit save and reload. Simulated backup failure preserved the manual draft. Successful acceptance left SQLite unchanged until an explicit save. Exact undo passed. Existing edit, A → B → A, stale result and R40-01 cases passed, including HTTP 200 and 657-byte retrieval.
- **P06** Screenshots show the 280 px Chrome 161 panel content with synthetic input and fake responses.

| Consent | Quota and retry | Comparison |
| --- | --- | --- |
| ![Reviewed request](phase-4-1/provider-confirm.png) | ![Local queue](phase-4-1/provider-queue.png) | ![Simulated proposal](phase-4-1/provider-review.png) |

## Open checks

`py check_extension.py extension/dist` exited 1. The case-insensitive heuristic matched 300 lowercase `function(` occurrences. Case-sensitive matches, other rules and worker hits were zero. Lucide directive and Starlette httpx deprecation warnings remain. Installed toolbar, permission dialogs, zoom and screen-reader use were not exercised. Heuristic screening can miss sensitive content. No hosted account access, live retention, quota, regional eligibility, billing, quality, remote cancellation or live authorization was tested. These results cover local integration only.

# Phase 4.0 · Offline mock AI workflow

## R40-01 Unicode persistence

20 December 2026 · Windows · v0.4.0 · reviewed baseline `c9f910a` · correction `4c01693`. The tested extension tree was `dd4b4d68753a2ae088fb0ad52605e21a15730073`. Both builds emitted `index-BE1mL1tk.js` with SHA-256 `5530ACEA79279F423C1A8726DBD285DF79468EF256DACC0B765B5E693739ED98`.

**Before the correction** the two new Node regressions failed. The provider split the rocket emoji after 99 ASCII letters and accepted an unpaired surrogate. In the packaged extension, accepting the suggestion and choosing Save to library returned HTTP 422 for `draft`.

**After the correction** the [browser test](../extension/test-library.mjs) enters 99 copies of `a` followed by 🚀, edits a multilingual manual draft, runs the simulation and accepts the addition. It checks the editor and the original note and draft retrieved via FastAPI from temporary SQLite. After a reload it restores the manual text, including the decomposed accent, trailing spaces and newline, then verifies that SQLite still contains the accepted draft.

| Chrome for Testing | Library suite completion (UTC) | Save | Exact retrieval | Restore |
| --- | --- | --- | --- | --- |
| 161.0.8219.4 | 11:33:26 | HTTP 200, v1 | 657 UTF-8 bytes | Passed |
| 116.0.5845.96 | 11:33:53 | HTTP 200, v1 | 657 UTF-8 bytes | Passed |

- In `backend`, `.venv/Scripts/python.exe -m pip check` and `.venv/Scripts/python.exe -m unittest discover -s ../tests -v` passed with 14 tests.
- In `extension`, `npm.cmd ls --depth=0`, `npm.cmd test` and `npm.cmd run test:library` passed. Node 24.12.0 ran 15 checks. TypeScript and Vite built for Chrome 116. Offline, recovery with restart, simulation and library suites passed on Chrome 161. For the additional minimum-version library run, Playwright 1.66.1 launched the official Chrome for Testing 116 Win64 executable with `--headless=new` in a temporary profile using the same dist directory.
- [Node coverage](../extension/test-mock.mjs) includes 48- and 100-grapheme boundaries, joined emoji with skin tone, flags, combining accents, Hindi, Chinese and Arabic. Each response field rejects isolated high and low surrogates and reversed pairs. The existing 1,024 UTF-16 unit limit still applies to each field.
- The static extension checker returned 1 on 301 lowercase `function(` matches, zero case-sensitive matches and zero worker matches. The existing Lucide and Starlette warnings remain. Installed Chrome toolbar, screen reader and zoom checks were not run. No existing local drafts were migrated.

## Original Phase 4.0 evidence before R40-01

20 December 2026 · Windows · extension 0.4.0 · baseline `510ddc6` · extension Git tree `6ffa743ac7d87d44b10739089d9dc10863200a9c`. Both production builds emitted `index-B-7g1xeg.js`, SHA-256 `8A27748D98A72FE5EE5192296A0571B74979DC1DDADEA99918D7E666198ADF08`. The manifest changed only its version.

## Phase 4.0 verification

| Directory | Command | Observed result |
| --- | --- | --- |
| backend | `.venv/Scripts/python.exe -m pip check` and `-m pip freeze` | No broken requirements. Python 3.12.2, FastAPI 0.168.3, Pydantic 2.14.4, uvicorn 0.58.0 and httpx 0.29.0. |
| backend | `.venv/Scripts/python.exe -m unittest discover -s ../tests -v` | All 14 passed, including feasibility and SQLite regression tests. |
| extension | `npm.cmd ls --depth=0` and `npm.cmd test` | Dependencies present. Node 24.12.0, TypeScript 7.1.2 and Vite 8.4.4. Production build and 12 Node checks passed. Offline editing, recovery with restart and simulation passed at 09:19:51, 09:20:01 and 09:20:14 UTC. |
| extension | `npm.cmd run test:library` | Rebuild and real FastAPI/SQLite suite passed at 09:20:32 UTC. Temporary database and server restart included. |

Playwright 1.66.1 loaded the production extension into isolated persistent profiles using headless Chrome for Testing 161.0.8219.4. The extension page was discovered through its worker. Synthetic Docker inputs only. The offline simulation suite ran before launching FastAPI, with the context offline and zero HTTP requests or page errors observed.

- **M01** Nothing selected initially. Keyboard selection and exact JSON matched one note and the Dockerfile. Unselected notes, lecture URL, timestamps stored separately, file names, history, images, PDF contents and flagged items were excluded. The manual Create draft and export path still passed.
- **M02** The initial test failed on the missing mock module. The implemented provider returned repeatable Docker output. Empty input, malformed types, blank fields, extra fields and oversize fields were rejected. Only three nonempty strings up to 1,024 UTF-16 units each are displayed.
- **M03** Verified duplicate activation starts one job, cancel, forced timeout, retry, selection and draft changes, clear, reload, a second window and stale acceptance before a storage event. A timer held across SQLite lecture switches A → B → A could not restore a proposal. Unit tests also use a provider that ignores cancellation. The timeout test shortened the eight-second timer to 75 ms in the test page.
- **M04** Discard and simulated quota failure preserved the original draft, backup and base. Acceptance retained the editing version, left SQLite v1 unchanged and marked the browser draft unsynced. Reload and restore returned exact text including whitespace. Windows textarea display normalizes CRLF to LF. After the initial comparison failed, the test checks stored text exactly and normalizes only the display expectation.
- **M05–M06** Keyboard activation, focus after discard and acceptance, and 280 px overflow checks passed. The first screenshots showed the sticky export bar obscuring review controls. It now scrolls with the page during review. Screenshots below show the simulation region and accepted editor. Recovery autosave samples for a 1,267,085-byte session measured 8.1 ms median, 10.6 ms p95 and 11.6 ms maximum over 30 inputs.

| Input selection | Proposal comparison | Accepted draft |
| --- | --- | --- |
| ![Selected Docker text](phase-4-0/mock-input.png) | ![Review proposed addition](phase-4-0/mock-compare.png) | ![Focused editor with restore and unsaved library status](phase-4-0/mock-accepted.png) |

## Phase 4.0 limitations

The unmodified extension builder checker `py check_extension.py extension/dist` exited 1. Pattern counts were 0, 0, 301, 0 for the production bundle and all zero for the worker. All 301 hits were lowercase `function(` with zero case-sensitive matches. The Lucide directive and Starlette httpx warnings remain.

Common link and credential markers are filtered heuristically. Review selections manually. The mock is template-based and has no visual analysis or research. The existing Chrome storage guard cannot make simultaneous cross-window writes atomic. Installed Chrome toolbar, permissions, minimum Chrome 116, screen reader and browser zoom were not tested. No live provider, Udemy, research or publishing integration was exercised.

# Phase 3.1 · Reliability and recovery

20 December 2026 IST · Windows · v0.3.1 · [review baseline](reviews/phase-3-review.md) · [checklist](tasks/phase-3-1.md). Synthetic Docker fixtures, temporary browser profiles and a temporary SQLite file only. The manifest diff changes only the version. No provider, course access, cloud sync or Notion calls.

## Review corrections

20 December 2026 IST · v0.3.1 · baseline `98707a4`. Before the changes, the normal backup action was missing on the first step and the API accepted `01:0२` with HTTP 200. Both regressions now pass.

- **R31-01** After successful autosave, Enter downloaded the expected session JSON and retained keyboard focus at each step. Checks covered exact manual and previous draft text, notes, stored attachments, PDF metadata only, unrelated storage exclusion, unchanged session data, no HTTP requests and no horizontal overflow at 280 px. See [step 1](phase-3-1/backup-step-0.png), [step 2](phase-3-1/backup-step-1.png), [step 3](phase-3-1/backup-step-2.png) and [step 4](phase-3-1/backup-step-3.png).
- **R31-02** TypeScript and API tests covered blank, minute and hour formats, invalid ranges and mixed digits. Reading a seeded v7 record preserved its payload. An unchanged invalid write returned 422 without advancing the version. The [library guidance](phase-3-1/legacy-timestamp.png) directed the user to Capture notes. Explicit correction to `01:02`, rebuild and save produced v8.

Reran the commands listed below. Python passed 14/14, Node passed 7/7, and TypeScript and Vite production builds passed. The pinned Python environment, pip check and npm ls --depth=0 passed. The Lucide directive and Starlette httpx deprecation warnings remain. Offline, recovery (including restart) and real FastAPI/SQLite library suites passed in Chrome for Testing 161.0.8219.4 with Playwright 1.66.1. The packaged page was exercised in temporary profiles. Installed Chrome toolbar and permission flows were not tested. No live services were used.

The 30 autosaves with a 1,267,085-byte session measured 8.55 ms median, 14.3 ms p95 and 24.1 ms maximum. The 1.45M draft took 262 ms. These are single-run observations.

**Separate static check** — `check_extension.py extension/dist` exited 1. The case-insensitive rule matched 298 lowercase `function(` occurrences in `index-BzCDqA8J.js` and zero with case sensitivity enabled. Other patterns and the worker had zero matches. Bundle SHA-256 was `749D0D36EFBCF4F9CA9D010E3BB78E2E7DA96623D50B119ACE4D91522762E20A`.

## Original Phase 3.1 verification before review corrections

| Directory | Command | Final result |
| --- | --- | --- |
| backend | `.venv/Scripts/python.exe -m pip check` and `-m pip freeze` | No broken requirements. Python 3.12.2, FastAPI 0.168.3, Pydantic 2.14.4, uvicorn 0.58.0 and httpx 0.29.0 matched the pins. |
| backend | `.venv/Scripts/python.exe -m unittest discover -s ../tests -v` | 12 passed, including 7 library tests and 5 earlier feasibility tests. |
| extension | `npm.cmd ls --depth=0` and `npm.cmd test` | Dependencies present. TypeScript and Vite production build, 6 session tests, 1 limits suite, offline extension and recovery journeys passed. |
| extension | `npm.cmd run test:library` | Production rebuild and live FastAPI/SQLite journey passed with Chrome for Testing 161.0.8219.4. Playwright 1.66.1, Node 24.12.0, Vite 8.4.4. |

The final browser runs ended at 19:18:27, 19:18:38 and 19:18:54 UTC on 19 December (20 December locally). The original browser test needed a wait for the load dialog to close before comparing drafts. A status assertion was narrowed to exact text to distinguish saved and unsaved labels.

## Evidence by task

| Task | Observed result |
| --- | --- |
| T01–02 | The regression on v0.3.0 reported `[true,true]` for reset and restored outdated flags instead of `[false,false]`. The same scenarios now pass. Cancel kept populated A, accept opened B, reload kept B and resave left one v1. Clear and re-enter without reload removed files, notes, draft and base. Unit tests mutate independent defaults. |
| T03 | Cancelling rebuild left the session unchanged. A failed backup stopped replacement. After a successful rebuild, reload and full browser restart, restore returned the exact manual text including its trailing newline and flagged changed inputs. The backup is browser-only and scoped to the active session. |
| T04 | A test override repeatedly threw QuotaExceededError on session writes. Retry after restoring storage succeeded. Downloads were checked before and after draft creation, including code, image data and PDF metadata. The Markdown download still matched the edit. |
| T05 | A second client wrote v2 while the panel edited v1. Refresh and reload retained the v1 base, exposed the conflict, and preserved both texts. The downloadable browser copy retained v1. Explicit open resolved to v2. Changed URLs colliding with existing rows could not replace them. Deleted rows required explicit recreation. |
| T06 | The browser harness discarded successful HTTP responses after real database commits. Create, replace and delete were verified by rereading. Replacement advanced once to v3. An intervening edit left SQLite and the browser divergent with a visible warning. No automatic write replay. Python also checks stale IDs and duplicate retries. |
| T07 | Malformed JSON and a null note produced recovery UI. Downloads matched original strings, no synthetic marker appeared in console messages, cancelling reset retained storage, and confirmed reset allowed a saved SQLite record to reopen. |
| T08–09 | Boundary and over-limit tests cover titles, URL, timestamp, note count/body, draft, attachments and serialized UTF-8 requests including 4,500,000 bytes. Exact, query and fragment URLs stayed distinct. The backend read a legacy snapshot without rewriting it. |
| T10–11 | Verified page reload, separate server process restart, and a full Chrome for Testing close/relaunch with the same temporary profile. A separate native panel API probe at 360 × 676 kept a note across tab switch and panel close/reopen. Automated journeys used the packaged extension URL. Enter activation, Escape and focus return on the viewer, confirmation cancellation and horizontal overflow at 280 px passed. Chrome save status and SQLite status are separate. |
| T12 | With a padded synthetic SVG and a 1,267,085-byte serialized session, 30 input events through synchronous localStorage completion took 9.5 ms median, 11.9 ms p95 and 13.6 ms maximum. One 1,450,000-character draft took 262 ms from Save click through visible SQLite confirmation. These are local samples, not service guarantees. Storage remains synchronous. |

## Screenshots

| Storage failure before drafting | Unreadable storage |
| --- | --- |
| ![Unsaved edits](phase-3-1/recovery-unsaved.png) | ![Recovery options](phase-3-1/recovery-reset.png) |
| ![Rebuilt draft](phase-3-1/recovery-rebuilt.png) | ![Recovered draft](phase-3-1/recovery-restored.png) |
| ![Concurrent edit](phase-3-1/conflict.png) | ![Verified lost response](phase-3-1/reconciled.png) |

[Native panel draft](phase-3-1/native-draft.png). Full-page captures can show sticky controls over scrolled content.

## Outstanding checks

The unmodified extension builder command `py check_extension.py extension/dist` exited **1** for `assets/index-DkTbO_Y_.js` (SHA-256 `FE454CA218683D458D63965CBAFF2C3842700FCA08485F28D803B2845E1B6B02`). Running the checker's four REMOTE_PATTERNS on that file gave 0, 0, 298, 0. All 298 hits were lowercase `function(`. The same third expression with case sensitivity returned zero. The worker returned zero for all four. This is a heuristic false positive, not a passing static check. No rule was disabled.

Vite reported Lucide client directives and Starlette warned about the httpx test client. Physical toolbar clicks and permission prompts in installed Chrome remain unverified. The tests used isolated Chrome for Testing, without installing into a personal profile. No screen-reader assessment, hard power loss, Docker container execution or real provider and publication tests. Recovery JSON is a local download, with no automatic reimport.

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
