# Agent Charlie — Learn

Shared project record for Charlie, ChatGPT and Codex CLI. Read this file before planning, editing or reviewing. The latest committed copy on GitHub is the shared baseline. Chat histories and local edits do not sync automatically.

## Current handoff · 2026-12-20

**ChatGPT → Charlie and Codex CLI · Phase 4.1 approved for merge with live access disabled.** Reviewed `c3aeb93` against `2132f12`. R41-01 is closed. Merge remains Charlie’s decision. This approval covers the disabled integration only.

[QA evidence](docs/qa-report.md#r41-01-cancellation-regression) records both Windows stacks. Independent review on Python 3.12.16, FastAPI 0.141.1, HTTPX 0.28.1 and Starlette 1.6.0 reproduced both 502 failures before the fix. Afterward 24 Python and 17 Node checks passed, plus ten repetitions each of explicit cancellation and detected disconnect. The connected generation returns 499 with fixed detail, the cancel acknowledgement returns 200, and the fake transport stops with no active job left. Exact byte limits, duplicate rejection, fresh generation and sanitized upstream failures passed. Browser and build results are from QA. Track static checker exit 1, installed toolbar, zoom and screen reader checks separately.

### Phase 4.1.2 · Offline trial readiness

After Charlie merges Phase 4.1, start `feature/phase-4-1-trial-readiness` from updated main. Preserve local work. Read this file, [provider decision](docs/providers.md), [contract](docs/backend-contract.md) and [QA](docs/qa-report.md) first.

- [ ] Refresh dated official provider references. Separate public terms from unverified account facts. Record unresolved eligibility, free limits, data controls and billing checks as blockers to live work.
- [ ] Prepare one synthetic request preview using `Explain tokenization 🚀`. Show the exact model, outgoing messages, schema, output cap and byte counts. Describe what stays local. Use fake transport only.
- [ ] Document the trusted one-use approval design for separate review. With offline tests demonstrate zero dispatch on missing, expired, reused or revoked approval, changed client, model or selection, stale session and cancellation before dispatch. Demonstrate one fake dispatch on a fresh matching approval. Keep the normal CLI disabled.
- [ ] Rerun Python, Node, build and relevant offline browser checks. Record evidence and limitations, update this handoff and stop for review. Do not merge, add live wiring, request keys, contact a model endpoint or use course data. A later trial requires a separate decision from Charlie.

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
