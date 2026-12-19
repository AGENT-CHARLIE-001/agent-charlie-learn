# Agent Charlie — Learn

Charlie is a Chrome side panel for collecting lecture notes and exporting editable Markdown. It works offline and can save multiple lecture snapshots to a local FastAPI and SQLite library. AI, automated research and Notion publishing are future work. See [AGENTS.md](AGENTS.md) for the current handoff.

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
5. Create a draft, edit it and export Markdown. Going back to change inputs preserves the draft. **Inputs changed** warns that it may still include removed files or omit edits. Choose **Review changes** to inspect current inputs before rebuilding. Rebuilding replaces manual edits after confirmation. Export the older draft first if you want both copies.

One session is shared across tabs. Text, notes and image previews autosave in the extension's local storage in this browser profile. PDF selection stores only the name and size. Export includes code and text, with filename references for images and PDFs. Keep original files. Export before clearing a session, switching to a new lecture or uninstalling. Use only permitted material and avoid secrets in URLs or attachments.

## Optional local library

From the repository root in PowerShell, set up Python 3.12 once.

```powershell
py -3.12 -m venv backend/.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend/requirements-dev.txt
```

1. Reload the built extension. The library needs the new loopback permission. Open **Library** while the server is stopped. Copy the command shown in the dialog, which includes this installation's extension ID.
2. Run it in PowerShell from the repository root. Leave the terminal open and click **Refresh library**. Ctrl+C stops the service.
3. Create a draft and choose **Library → Save to library**. Changes after that autosave in Chrome only. Save again to update the SQLite copy. Exact lecture URLs identify records. Use a stable URL without credentials, tracking or session parameters.
4. **Open lecture** restores the snapshot into Chrome. Clearing Chrome's session leaves the library intact. Deleting an entry removes only its database copy.

Data is stored in plain SQLite under `%LOCALAPPDATA%\CharlieLearn\library.sqlite`. Use only on a trusted single-user machine. See [backend contract](docs/backend-contract.md) for limits, backup and recovery.

## Test

From `extension/`, run `npx.cmd playwright install chromium --no-shell` once, then `npm.cmd test`. The test builds the extension and uses a temporary Chromium profile. Screenshots go to ignored `test-output/`. See [QA results](docs/qa-report.md) for scope and limitations.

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
