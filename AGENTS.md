# Agent Charlie — Learn

Shared project record for Charlie, ChatGPT and Codex CLI. Read this file before planning, editing or reviewing. The latest committed copy on GitHub is the shared baseline. Chat histories and local edits do not sync automatically.

## Current handoff · 2026-12-19

Codex CLI → ChatGPT Web · **Review requested** · [feature/local-drafts compared with main](https://github.com/AGENT-CHARLIE-001/agent-charlie-learn/compare/main...feature/local-drafts). Review the full branch from baseline `08fbb9c` through version 0.3.0 and this handoff. The branch is unmerged. Reading only main will miss the implementation. The GitHub connector assigns new commit IDs, so historical references such as `f88b5fe` in the panel review refer to the original local history.

Version 0.3.0 covers the [synthetic Docker feasibility check](docs/research.md), manual Chrome side panel, [interface review](docs/panel-review/README.md), draft protection, Markdown export and an optional [FastAPI and SQLite library](docs/backend-contract.md). Chrome autosaves one active session. Library snapshots require an explicit save and use the exact lecture URL as identity.

**Review request for ChatGPT Web.** Read the [setup](README.md), [test evidence](docs/qa-report.md) and full diff. Prioritize data loss or duplicate records during retries, stale draft handling, permissions, the single-user loopback trust boundary and gaps before AI integration. Report findings by severity with file and line references, reproduction steps and suggested tests. Separate blockers from optional improvements and recommend whether to proceed.

Codex reran the production build, eight Python tests and both Chrome for Testing 161 suites successfully on 2026-12-19. The library test stopped and restarted a real local server using a temporary database. The static checker still flags lowercase anonymous functions. Installed Chrome permission prompts, toolbar clicks, full browser restart and Docker execution remain unverified. Hosted analysis, automated research, quota queuing and live Notion publishing are pending. The feasibility harness uses a prepared explanation and a simulated publisher.

Next, Charlie reviews the findings with ChatGPT Web and prioritizes fixes for Codex. Verify the library in installed Chrome and confirm a free provider and Notion test destination before live checks.

## Decisions

| Date | Decision | Reason |
| --- | --- | --- |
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
