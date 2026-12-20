# Agent Charlie — Learn

Charlie is a Chrome side panel for collecting lecture notes and exporting editable Markdown. It works offline and can save multiple lecture snapshots to a local FastAPI and SQLite library. An optional local simulation lets you practice reviewing suggestions. Live AI, automated research and Notion publishing are future work. See [AGENTS.md](AGENTS.md) for the current handoff.

## Run on Windows

Use Node.js 24 and Chrome 116 or newer. From the repository root in PowerShell run the following commands.

```powershell
Set-Location extension
npm.cmd ci
npm.cmd run build
```

1. Open `chrome://extensions`, enable Developer mode, click **Load unpacked** and select **extension/dist**. Reload the extension here after rebuilding.
2. Click **Agent Charlie — Learn** in the Extensions menu. Pin it for daily use.
3. Enter the four fields from the [Docker lesson](tests/fixtures/docker/lesson.json). Start the session, add a timestamp and note, and choose `server.py`, `Dockerfile` and `ports.svg` from that directory.
4. Preview the selection. Scroll code horizontally or enlarge a diagram and use the zoom controls. Escape closes the viewer.
5. Create a draft, edit it and export Markdown. Going back to change inputs preserves the draft. **Inputs changed** warns that it may still include removed files or omit edits. Choose **Review changes** to inspect current inputs before rebuilding. Confirming a rebuild keeps one previous draft in Chrome. **Restore previous draft** swaps the texts after confirmation. Changed inputs still need review. Opening another lecture or clearing the session removes this backup.

One session is shared across tabs. Text, notes and image previews autosave in the extension's local storage in this browser profile. PDF selection stores only the name and size. Export includes code and text, with filename references for images and PDFs. Keep original files. Export before clearing a session, switching to a new lecture or uninstalling. Use only permitted material and avoid secrets in URLs or attachments.

## Try the offline simulation

1. Follow the Docker example above. Add a note such as `EXPOSE 8000 alone left the host browser disconnected.` Create a draft and wait for **Saved in Chrome**. The backend can stay stopped.
2. On **Your draft**, choose **Simulate explanation**. Select the note and Dockerfile. Inspect **Exact mock input** before running. Only selected text and its kind enter the mock. Images and PDFs are unsupported. Common link and credential patterns disable an entire item. This filter can miss sensitive text or block harmless examples. Review your selections and never include secrets.
3. Choose **Run simulation**. A local template recognizes Docker EXPOSE examples and otherwise offers study prompts using excerpts. Nothing is uploaded. You can cancel and retry. Requests time out after eight seconds. Editing the draft, leaving the step, changing sessions or reloading closes the review. Changing the selection cancels a running request.
4. Compare the proposed addition with your draft. **Discard suggestion** leaves the draft and backup alone. **Accept addition** appends the simulated section and makes the exact prior draft your one browser backup. **Restore previous draft** works after reload. Existing manual sections remain intact, including any pending research placeholders. Use **Library** separately to update SQLite.

If the action is missing, resolve any storage warning and review changed inputs before rebuilding. The mock requires a current, nonempty draft.

## Preview a provider request

Version 0.4.1 keeps **Local mock** as the default. No account or key is needed. The normal server disables hosted generation. See the [provider comparison](docs/providers.md) and [request contract](docs/backend-contract.md#provider-preview).

1. Use a synthetic note such as “Explain tokenization 🚀”. From a saved, current draft choose **Simulate explanation → Groq preview**.
2. Select permitted items and choose **Review request**. Check the destination, model, privacy notice and exact text. Changing the selection cancels confirmation. Use **Local mock** to work entirely offline.
3. **Confirm local test** sends only the reviewed items and request controls to your local FastAPI server. The normal server reports that Groq is disabled. The automated library suite starts a separate fake transport for synthetic responses, failures and quota tests. This build cannot send a live prompt.
4. If queued, keep the review open. At the indicated time, review and confirm again. No automatic retry occurs. Closing or reloading drops the selection and queued review, leaving the saved session intact. Accepting a suggestion uses the same backup and explicit SQLite save flow as the mock.

## Recover your work

- After Chrome saves, choose **Backup session** on any step, even before creating a draft. The local JSON includes notes, saved attachment data, PDF names and sizes, and any current and previous draft.
- If an older library session contains a timestamp with non-ASCII digits, open **Capture notes** and use digits 0–9 (for example, `01:02` or `01:01:02`) or clear the timestamp. Review any draft changes before saving again.

- **Chrome could not save this session** means edits are in memory. Keep the panel open, choose **Download recovery JSON**, then **Retry save**. The download contains the active session, any previous draft and stored attachments, including image data. It excludes PDF contents. Markdown is a separate export. Rebuilding stops if Chrome cannot persist the backup.
- **Session unavailable** means the stored session could not be loaded. Download the original before resetting. If malformed, the file may need manual repair. **Retry load** rereads storage. **Reset session** requires confirmation and leaves SQLite intact. Open Library after reset.
- Keep recovery files private. This build has no JSON import. You can read the file locally to recover text and reattach original files. Never enter credentials in notes, files or URLs.

## Optional local library

From the repository root in PowerShell, set up Python 3.12 once.

```powershell
py -3.12 -m venv backend/.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend/requirements-dev.txt
```

1. Reload the built extension. The library needs the new loopback permission. Open **Library** while the server is stopped. Copy the command shown in the dialog, which includes this installation's extension ID.
2. Run it in PowerShell from the repository root. Leave the terminal open and click **Refresh library**. Ctrl+C stops the service.
3. Create a draft and choose **Library → Save to library**. Changes after that autosave in Chrome only. Save again to update the SQLite copy. Exact lecture URLs identify records. Query strings and fragments create distinct keys. Use a stable URL without credentials, tracking or session parameters.
4. **Open lecture** restores the snapshot into Chrome. Clearing Chrome's session leaves the library intact. Deleting an entry removes only its database copy.

Data is stored in plain SQLite under `%LOCALAPPDATA%\CharlieLearn\library.sqlite`. Use only on a trusted single-user machine. See [backend contract](docs/backend-contract.md) for limits, backup and recovery.

**Upgrade both parts together.** Rebuild and reload the extension and restart FastAPI for the new versioned open response. Existing SQLite rows need no migration. Refreshing the list does not update your editing base. On conflict, **Compare copies** checks for an exact match. Download the browser copy before opening the library version, or change to a distinct URL and rebuild to save separately. If the server response is lost, the extension checks what was committed. When verification fails, refresh and review before retrying. There are no automatic write retries.

## Test

From `extension/`, run `npx.cmd playwright install chromium --no-shell` once, then `npm.cmd test`. This builds the extension, checks transitions and limits, and tests offline editing and recovery with temporary profiles, including a full browser restart. Screenshots go to ignored `test-output/`. See [QA results](docs/qa-report.md) for scope and limitations.

Run `npm.cmd run test:library` from `extension/` with port 8765 free. It launches the Python server against a temporary database and stops it afterward. From `backend/`, run `.\.venv\Scripts\python.exe -m unittest discover -s ../tests -v` for backend and feasibility checks.

## Project layout

| Path | Purpose |
| --- | --- |
| `extension/public/` | Static extension assets |
| `extension/src/` | Side panel, components, background logic, services, hooks, types and styles |
| `backend/app/` | API routes, services, model providers, data models, database access and integrations |
| `tests/fixtures/` | Synthetic learning materials for repeatable tests |
| `docs/` | Feasibility findings and design notes |

Keep credentials and personal lecture materials outside the repository. Remove each `.gitkeep` when its directory gains a tracked file.
