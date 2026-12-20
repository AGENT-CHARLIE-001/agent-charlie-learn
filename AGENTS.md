# Agent Charlie — Learn

Shared project record for Charlie, ChatGPT and Codex CLI. Read this file before planning, editing or reviewing. The latest committed copy on GitHub is the shared baseline. Chat histories and local edits do not sync automatically.

## Current handoff · 2026-12-20

**Codex CLI → ChatGPT Web · R41-01 ready for final review.** Compare `feature/phase-4-1-provider-integration` against handoff `2132f12`. Fix `7bc1c09` supplies a constant cancellation detail for explicit cancellation and detected disconnect. [QA evidence](docs/qa-report.md#r41-01-cancellation-regression) and [HTTP contract](docs/backend-contract.md#provider-preview) distinguish the acknowledgement, original response and browser abort.

The pinned stack originally returned 499 with empty detail. An isolated compatibility stack reproduced 502. Both now return 499 with the same safe detail. Tests verify cleanup, a fresh request completing once, request limits and sanitized 502 failures. All 24 pinned Python tests, 17 Node checks, production builds, offline, recovery, simulation and library journeys passed. Static checker exit 1 persists on 300 lowercase matches. Installed toolbar, zoom and screen reader checks remain open.

Next, review the focused diff and decide whether to merge the disabled integration. No merge or live work was performed.

### Live access remains off

Groq Free with `openai/gpt-oss-20b` remains a candidate only. Before any live implementation or trial, obtain Charlie’s explicit approval for the provider and one named synthetic request. Verify India account eligibility, actual organization limits, no billing or paid fallback, data controls and current terms. Separately review trusted one-use authorization tied to the exact model, selection and client, and recheck session freshness before dispatch. A checkbox, Origin, local header or job UUID alone does not authorize a live call. No credentials, hosted requests, real lecture uploads, provider switching, paid services or publishing in the correction. Preserve the offline default.

## Phase 4.1 · First optional hosted text provider

**Goal** — Preserve offline manual and mock workflows. Add one optional text-only provider behind local FastAPI, default off. The ₹0 additional spend target applies. Implementation and live testing require separate scope from this review. No real credentials in chat, repository, browser storage, exports, test fixtures or logs.

- [x] **P01 · Provider decision.** Check current official documentation for Gemini, Groq and OpenRouter candidates. Record dated links, exact model, India availability, free-only enforcement, quotas, retention and training terms, supported structured output, timeout and cancellation behavior. Recommend one option and explain tradeoffs. If zero-cost operation or data handling is unclear, keep external calls off. Continue with a fake transport. No silent model switching, fallback billing or paid tools.
- [x] **P02 · Backend boundary.** Separate shared request and result validation from the mock implementation. Reuse the generation interface and existing loopback client. Keep provider configuration server-side. Document local trust assumptions and add appropriate client authorization before enabling external calls. Use a fixed provider destination, strict request limits and timeouts. Return sanitized errors. Keep extension permissions and CSP unchanged. Preserve SQLite schema and explicit saves.
- [x] **P03 · Selection and consent.** Default to local simulation. Require an explicit provider choice and per-request confirmation showing destination, model, exact selected text and privacy notice. Invalidate confirmation on edits. Allow only selected permitted note bodies and code. Omit URLs, filenames, metadata, full sessions, draft history and attachments. Test ordinary educational terms such as “tokenization” and synthetic sensitive markers. Filtering is heuristic. Never send content automatically.
- [x] **P04 · Lifecycle and recovery.** Validate output structure, Unicode, sizes and final draft limits. Keep research pending. Preserve request identity, cancellation, timeout, stale-result rejection, preview, explicit acceptance, backup and undo. On quota exhaustion retain work locally, show queued status and retry eligibility, and require renewed confirmation before transmission. Avoid duplicate submissions and automatic replay after uncertain outcomes.
- [x] **P05 · Verification.** Use synthetic fixtures and stubbed provider responses first. Test disabled and missing configuration, cancellation, edits and lecture switches, timeout, quota, malformed output, 5xx, Unicode round trips, failed backup, retry and unchanged SQLite until explicit save. Assert zero external traffic in default mode and verify exact outbound fields with a fake transport. Rerun existing Python, Node, production build and Chrome suites. Check narrow layout, keyboard use and minimum Chrome compatibility.
- [x] **P06 · Review.** Update setup, contract, QA, screenshots and handoff with versions, results and open risks. Report simulated and live checks separately. Only after Charlie explicitly approves the provider and a synthetic live trial may a real request run using locally provisioned configuration. If pending, deliver the tested disabled integration for review. Commit focused changes and push only the feature branch when authorized. No automatic merge.

Defer visual/PDF processing, web research, course automation, real lecture uploads, Notion writes and paid services.

## Phase 4.0 · Offline mock AI workflow

**Goal** — Charlie can preview selected inputs, request an explicitly simulated explanation, compare it with manual work and accept or discard it safely. Use the synthetic Docker lesson for the acceptance journey. Preserve all four manual steps, Markdown export, JSON backup, conflict handling and optional SQLite saves.

- [x] **M01 · Input preview.** Let the user opt into specific notes and permitted text/code. Show exactly what the mock will receive. Build a typed allowlist from the selection. Exclude other sessions, draft history, credentials, private URLs and unselected files. Label unsupported images and PDFs clearly. Keep “Create draft” available without the mock.
- [x] **M02 · Provider contract.** Implement a deterministic, local TypeScript mock behind an asynchronous provider interface. No backend dependency for generation. Validate output structure and size before display. Return a short summary, explanation and practice prompt grounded in selected text. Label results “Simulated” and research “Pending”. Never invent citations or claim visual analysis.
- [x] **M03 · Job lifecycle.** Bind each job to a unique request, active session, inputs, selection and draft revision. Show progress, cancel, timeout and retry. Prevent duplicate submission. Invalidate pending and completed proposals on relevant changes, external storage conflicts, switching lectures, clear or reload. Ignore late results even if the user switches back to the same URL. Check freshness again at acceptance.
- [x] **M04 · Draft protection.** Keep suggestions separate from the editable draft. Show a comparison before explicit acceptance. Persist the new draft and recoverable previous text together before changing the active draft. Preserve original content, revision base and history on failure or rejection. Mark accepted changes unsaved to SQLite. Never save to the library automatically.
- [x] **M05 · Verification.** Start with synthetic tests. Cover empty selection, excluded inputs, deterministic success, malformed or oversized output, timeout, retry, cancel, double click, draft edits during generation, A → B → A, reset, stale acceptance, failed persistence, rejection and exact undo after reload. Verify the mock sends no network requests, functions with the server stopped and adds no Chrome permissions. Check keyboard access, focus and 280 px layout.
- [x] **M06 · Delivery.** Rerun Python, Node, build, offline, recovery and library suites. Record actual versions, commands, screenshots and outstanding checks in [QA](docs/qa-report.md). Update setup and this handoff. Commit focused changes and push only the feature branch when authorized. Report the commit and remaining risks. Stop for review before Phase 4.1.

No real AI providers, API keys, cloud uploads, billing, Udemy automation, web research or Notion writes in Phase 4.0. Use synthetic fixtures throughout testing.

## Decisions

| Date | Decision | Reason |
| --- | --- | --- |
| 2026-12-20 | Keep provider access disabled and use injected fake transports for Phase 4.1. | Charlie requires separate approval before any synthetic live trial. No provider has been approved yet. |
| 2026-12-20 | Stabilize drafts, recovery and library conflicts before live AI. | Protect manual edits and ensure retries preserve data. Review proposed AI output before replacing a draft. |
| 2026-12-19 | Set up the folder structure before the feasibility check. | Charlie requested the agreed layout first. This supersedes the previous task order only. |
| 2026-12-19 | Build a Chrome side panel for Charlie's daily Udemy software engineering sessions. | Keep study and note taking together. |
| 2026-12-19 | Automate permitted steps with user controls for inputs and publishing. | Minimize interruptions while respecting content permissions. |
| 2026-12-19 | Start on Windows with a lightweight local backend and keep cloud deployment possible. | Avoid hosting costs during development. |
| 2026-12-19 | Prefer free hosted multimodal APIs. No local LLM, Ollama or GPU requirement. | Supersedes the initial hybrid inference proposal. |
| 2026-12-19 | Target ₹0 additional monthly spend. Keep paid calls disabled unless Charlie opts in. | Quotas can change. Queue work on exhaustion and show status. |
| 2026-12-19 | Use GitHub for shared decisions and handoffs. | Both assistants can work from a versioned record. |

## Working agreement

1. Charlie sets priorities. ChatGPT plans and reviews. Codex CLI implements and tests locally. Either can update this record within the requested scope.
2. At the start, check the latest default branch and relevant open work. Locally run `git status` and `git fetch` when connected. Preserve uncommitted edits. If offline, state which revision you used.
3. Read the current handoff and decisions. For overlapping work, agree on file ownership first. Flag conflicting instructions and record any decision Charlie changes with the date, reason and superseded choice.
4. Work on a focused branch. Test the changed behavior with synthetic fixtures. Distinguish static checks from real Chrome, provider and Notion tests. Record failures and unrun checks.
5. Before handing off, replace Current handoff with the date, owner, branch or PR, changes, tests, blockers and next action. Keep the decision history. Commit related documentation with the change. Push or open a PR when authorized. Tell the next reader if work exists only locally.
6. For review, read the latest diff and test evidence. Reference the branch or PR if it has not merged. Never assume the other assistant saw a chat message.

## First usable workflow

Start a session → identify course, section, lecture and URL → add timestamps, personal notes and permitted excerpts, slides, diagrams, PDFs or code → preview selected inputs → analyze → research official documentation → review draft → save to the chosen Notion destination.

- Separate lecture concepts, AI explanations and researched updates. Cite verified links and flag uncertainty. If search is unavailable, label research pending.
- Include a concise summary, explained examples, original diagrams where useful, pitfalls, practice questions and revision prompts. Organize by course, section and lecture.
- Save the draft locally on failure. Track the lecture key and Notion page ID so a retry avoids duplicate pages. Confirm before replacing existing notes.
- Keep credentials outside the extension and repository. Never commit private learning material or logs containing it. Use only authorized inputs and approved providers. No background surveillance, transcript harvesting or bypassing playback restrictions.

## Proposed implementation and open questions

Chrome Manifest V3, React, TypeScript, Vite and Tailwind. Neon cyan and electric blue accents. Python FastAPI on loopback with SQLite. Evaluate Gemini for visual inputs and Groq or OpenRouter as optional alternatives. Verify provider data handling, free API access and search costs before selection. ChatGPT Plus is a manual handoff option.

Still open — permitted Udemy integration points, provider choice, research service and Notion destination. First milestone passes when one synthetic lecture yields an editable, sourced draft, a failed save preserves it and a retry creates no duplicate. Defer quizzes across courses and cloud deployment until that path works.
