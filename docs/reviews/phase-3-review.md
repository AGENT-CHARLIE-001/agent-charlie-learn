# Phase 3 review · Agent Charlie — Learn

20 December 2026 · ChatGPT · [Reviewed changes from 08fbb9c through 761acc7](https://github.com/AGENT-CHARLIE-001/agent-charlie-learn/compare/08fbb9c...761acc7) · [PR #1](https://github.com/AGENT-CHARLIE-001/agent-charlie-learn/pull/1) merged at 1b9897b. The feature tip and that merge have identical file contents. References below use the reviewed revision.

**Decision** — Keep the local prototype. Complete [Phase 3.1](../tasks/phase-3-1.md) before any live provider calls. Design work with synthetic inputs is feasible. No catastrophic loss was observed. Two state defects were reproduced in isolation. Other findings describe risks or missing evidence.

## Implementation and UX

The Manifest V3 panel uses React for capture, preview, draft editing and export. Chrome localStorage holds one active session. FastAPI and SQLite hold explicitly saved snapshots. Markdown export works without the server. Code previews use text and spans. The database uses an exact URL constraint, parameterized SQL, write transactions and version checks. Identical saves for a URL are idempotent. See [database code](https://github.com/AGENT-CHARLIE-001/agent-charlie-learn/blob/761acc7/backend/app/database/library.py#L48-L66).

Reviewed the [seven panel captures](../panel-review/README.md) and [library screenshot](../library.png). The dark navy and cyan hierarchy, sticky actions, zoom and stale warning work well in the examples. Distinguish browser autosave from pending SQLite changes. Later, add library search, course filters and a safe rendered Markdown preview. Keep the main panel focused on rendering as session transitions move into separately tested logic.

## High priority

1. **Restoring B marks it stale.** With a populated draft A open, load a clean saved B and confirm. [Panel lines 63–78 and 122](https://github.com/AGENT-CHARLIE-001/agent-charlie-learn/blob/761acc7/extension/src/sidepanel/main.tsx#L63-L122) treat a full snapshot as edits to A. B inherits an incorrect outdated flag and saving is blocked. The [library test](https://github.com/AGENT-CHARLIE-001/agent-charlie-learn/blob/761acc7/extension/test-library.mjs#L99-L105) clears A first. Test direct switching, reload and immediate resave.
2. **Clear mutates shared defaults.** Clear a populated draft. The same panel code assigns the [shared blank session](https://github.com/AGENT-CHARLIE-001/agent-charlie-learn/blob/761acc7/extension/src/services/session.ts#L3-L15) to next and then sets outdated. Isolated execution confirmed both defects. Use independent defaults and dedicated reset and restore transitions.
3. **Rebuilding discards manual edits after confirmation.** Edit a draft, change the inputs and rebuild. [Panel lines 100–112](https://github.com/AGENT-CHARLIE-001/agent-charlie-learn/blob/761acc7/extension/src/sidepanel/main.tsx#L100-L112) provide no undo. Retain a recoverable revision and test restoration after reload.
4. **Storage failure leaves incomplete recovery.** Simulate persistent quota failure while capturing notes before a draft exists. [Panel lines 154–163](https://github.com/AGENT-CHARLIE-001/agent-charlie-learn/blob/761acc7/extension/src/sidepanel/main.tsx#L154-L163) suggest exporting, but Markdown cannot preserve the complete session. [Lines 362–374](https://github.com/AGENT-CHARLIE-001/agent-charlie-learn/blob/761acc7/extension/src/sidepanel/main.tsx#L362-L374) leave malformed storage stranded on reload. Offer a local recovery download, retry and confirmed reset.
5. **Refresh can hide a conflicting edit.** Load v1, update the database independently to v2, then refresh and save the old working copy. [Library lines 37–70](https://github.com/AGENT-CHARLIE-001/agent-charlie-learn/blob/761acc7/extension/src/components/Library.tsx#L37-L70) use the new list version for replacement. A generic confirmation can overwrite unseen edits. Return the payload and its version together, retain that base revision through reload and reconcile uncertain saves before retrying.
6. **Cloud consent is pending.** Before Phase 4 live calls, preview the selected material and provider, omit unrelated drafts, private URLs and secrets, verify retention and free limits, and require explicit approval. Keep paid fallback off. Preserve manual edits and offer AI output as a proposed revision.

## Medium priority and boundaries

- Exact URL identity allows variants of one lecture. Document examples and preserve originals. Avoid destructive normalization or migration.
- [Backend validation](https://github.com/AGENT-CHARLIE-001/agent-charlie-learn/blob/761acc7/backend/app/main.py#L21-L60) limits note count and draft length beyond UI checks. Check serialized request bytes too. The [library dialog](https://github.com/AGENT-CHARLIE-001/agent-charlie-learn/blob/761acc7/extension/src/components/Library.tsx#L121-L131) suggests server startup even for validation and conflict errors. Tailor actions to failure type.
- Whole-session synchronous writes on each edit warrant timing with large attachments. Measure before changing storage. PDFs retain only name and size. Image bytes remain local and Markdown references filenames.
- [Manifest](https://github.com/AGENT-CHARLIE-001/agent-charlie-learn/blob/761acc7/extension/manifest.json#L7-L14) uses sidePanel and HTTP loopback host access. CSP limits connections to port 8765. [Local API](../backend-contract.md) checks Host, Origin and headers. These checks assume a trusted single-user computer. The database is plaintext. Keep the server on loopback, provider credentials outside the extension and real materials outside Git.

## Evidence and limitations

The reviewer reran eight Python tests successfully with Python 3.12, FastAPI 0.141.1 and Pydantic 2.13.4, different from the project pins. Extracted update logic reproduced findings 1 and 2 in Node. These were isolated checks. The reviewer did not rebuild or rerun Chrome.

[Codex QA](../qa-report.md) records a production build, Chrome for Testing 161 offline and library suites, real server restart with temporary SQLite, and eight Python tests. The static checker still reports a case-insensitive Function heuristic. Installed Chrome prompts, physical toolbar clicks, full browser restart, accessibility and Docker execution need separate evidence. The [feasibility fixture](../research.md) uses prepared text and simulated publication. No live research, provider, quota or Notion result is established.
