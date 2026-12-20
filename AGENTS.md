# Agent Charlie — Learn

Shared project record for Charlie, ChatGPT and Codex CLI. Read this file before planning, editing or reviewing. The latest committed copy on GitHub is the shared baseline. Chat histories and local edits do not sync automatically.

## Current handoff · 2026-12-20

**ChatGPT → Codex CLI · Finish Phase 3.1 on `fix/phase-3-1-reliability`.** Reviewed v0.3.1 at `341c576` against `8eafd52`. The branch is unmerged. The reviewer reran 12 Python and 7 Node checks successfully and inspected the recorded browser evidence. Two corrections remain against the [checklist](docs/tasks/phase-3-1.md). See [QA](docs/qa-report.md), [setup](README.md) and [backend contract](docs/backend-contract.md).

1. Check status and fetch origin. Safely incorporate this remote handoff into the existing fix branch before editing. Preserve local work. Start with regression tests for both cases below.
2. **R31-01 / T04** — Offer a keyboard-accessible “Backup session” action during normal operation on all four steps, including before draft creation. Reuse recoveryJSON and the local download helper. Keep emergency export, damaged-session recovery and Markdown export working. Test successful autosave at each step, exact manual text, previous revision, notes, stored attachments, PDF metadata only and exclusion of unrelated storage. Verify no session changes, external requests or horizontal overflow at 280 px.
3. **R31-02 / T08** — Use ASCII digits consistently for new timestamps in the panel, TypeScript and FastAPI. Test blank, valid mm:ss and hh:mm:ss, invalid ranges and mixed digits such as `01:0२` on both sides. Preserve read access to earlier SQLite records without silent rewriting. Test that an older timestamp can be opened and corrected before resaving.
4. Run pinned Python tests, dependency checks, production build, Node checks and offline, recovery and library browser suites. Record actual results and new synthetic UI evidence in docs/qa-report.md. Update the checklist and relevant docs. Report the static checker separately (previously exit 1 on 298 lowercase matches) and distinguish installed Chrome checks from Chrome for Testing.
5. Update this handoff with results and remaining gaps. Preserve the Phase 4.0 section below. Commit and push only this fix branch when authorized. Return the commit, tests, screenshots and merge recommendation for review. Do not merge or start Phase 4 in this pass.

## Phase 4.0 · Mock AI workflow after Phase 3.1 merges

Once the fixes are reviewed and merged, start a separate `feature/phase-4-0-mock-ai` branch from updated main. Keep manual drafting available offline. Use synthetic data and a deterministic local mock only. No external calls, credentials, paid services, new permissions, Udemy automation or Notion writes.

- Let the user select and preview inputs. Build a typed request from only the selected material. Exclude unrelated drafts, library data, private URLs and secrets. Identify the mock clearly and label research pending.
- Define a provider interface and validate structured results. Bind each job to a session, input revision and draft revision. Show progress, cancellation and recoverable errors. Discard or isolate late responses after edits, cancellation, reset or lecture changes.
- Show proposed notes separately. Only explicit acceptance may replace the current draft, with a recoverable backup. Reject, invalid output, timeout or failed backup must preserve manual work. Keep SQLite saves explicit.
- Test success, rejection, failed persistence, retry, invalid output, cancellation, double submission, editing during generation and switching from lecture A to B. Verify no external traffic. Document results before considering a live provider.

## Decisions

| Date | Decision | Reason |
| --- | --- | --- |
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
