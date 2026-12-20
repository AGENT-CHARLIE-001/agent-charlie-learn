# Phase 3.1 · Reliability and recovery

Owner — Codex CLI. Start with [AGENTS.md](../../AGENTS.md) and the [review](../reviews/phase-3-review.md). See the [Phase 3.1 evidence and limitations](../qa-report.md). T10 covers the isolated browser restart. Installed Chrome toolbar and permission behavior remains unverified. The static heuristic is documented as a failure.

## Start safely

- [x] Check status and fetch origin. Verify the repository, latest origin/main and any existing work on fix/phase-3-1-reliability. Create that branch from origin/main or safely resume it. Preserve unrelated edits and commits. Never reset or force-push.
- [x] Use synthetic fixtures, a temporary browser profile and a temporary database. Preserve the offline workflow, branding, permissions and existing SQLite records. No provider calls, Udemy automation, Notion publishing or new permissions.

## Required fixes and acceptance tests

- [x] **T01 · Restore.** First demonstrate the populated A → saved B bug in a regression test. Separate editing, restoration, rebuilding and reset. Cancel preserves A. Confirm loads B exactly, with no stale warning, including after reload. Saving unchanged B leaves one record and the same version.
- [x] **T02 · Reset.** Reproduce the shared-default mutation. Create fresh sessions with independent nested values. Remove reference-equality checks for emptiness. Clear a draft and start another without a reload. Verify no previous content, stale flag or library identity survives.
- [x] **T03 · Rebuild.** Preserve at least one previous manual draft across reload. Keep it scoped to the correct session. Rebuilding after cancellation changes nothing. Restore exact prior text and flag changed inputs correctly. If backup persistence fails, preserve manual work and offer recovery.
- [x] **T04 · Storage failure.** Keep unsaved edits in memory, display accurate status and provide retry plus full local JSON export at every step, including before a draft exists. Test repeated failures, recovery and exported content. Include stored attachments only, never credentials. Preserve the existing Markdown export.
- [x] **T05 · Concurrent edits.** Return the record ID and version with the opened snapshot from one consistent read. Retain the editing base through reload. Refresh must not advance it. Test independent v2 changes while editing v1. Inform the user of the conflict, preserve both versions and offer explicit resolution. Handle deletions and URL changes without silently replacing another record.
- [x] **T06 · Uncertain writes.** Simulate a committed create and replacement whose responses are lost. Distinguish uncertainty from a known failure, refresh and reconcile exact content and revision before retrying. Verify one row, no extra version increment and no overwrite of intervening changes. Check deletion recovery as well.
- [x] **T07 · Corrupted storage.** Test malformed JSON and invalid shapes. Offer local download of recoverable data and confirmed reset. Keep valid library records accessible. Never silently discard the original or expose raw data in logs.

## Additional improvements

- [x] **T08** Align client and API limits for notes, URLs, drafts, files and UTF-8 request size. Test boundaries and over-limit cases. Explain errors with the relevant remedy. Show the startup command only when appropriate.
- [x] **T09** Document exact URL identity, including query and fragment variants. Test current behavior without rewriting saved URLs.
- [x] **T10** Verify reload, server restart and full browser restart separately. Record installed Chrome toolbar and permission behavior when available.
- [x] **T11** Check keyboard operation, focus return, narrow panels and clear browser versus library save status.
- [x] **T12** Measure large-session autosave and library responsiveness on synthetic data. Document results before proposing storage changes. Keep state transitions separately testable.

## Verification and handoff

- [x] **R31-01 / T04** Verify keyboard JSON backup after normal autosave on all four steps, including content, privacy, unchanged storage and 280 px layout.
- [x] **R31-02 / T08** Verify matching ASCII timestamp rules and explicit correction of earlier SQLite records. See [regressions and screenshots](../qa-report.md#review-corrections).

- [x] Follow [setup](../../README.md). Run the pinned backend tests and dependency checks. From extension run npm.cmd test and npm.cmd run test:library, including a production build. Investigate the static checker's Function warning and document the exact result without suppressing checks.
- [x] Update [QA](../qa-report.md), [backend contract](../backend-contract.md) and setup instructions where affected. Include commands, versions, regression evidence, screenshots of changed UI, outstanding warnings and unrun checks. Separate simulated behavior from actual Chrome and SQLite results.
- [x] Replace only the current handoff in AGENTS.md and append decisions as needed. Include branch, changes, tests, limitations and next reviewer. Commit focused changes. Push only the feature branch when authorized. Return commit IDs, changed files and remaining issues to Charlie. Do not merge or start Phase 4.
