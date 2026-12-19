# Agent Charlie — Learn

Charlie is an offline Chrome side panel for collecting lecture notes and exporting editable Markdown. AI, automated research, the backend and Notion publishing are future work. See [AGENTS.md](AGENTS.md) for the current handoff.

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

## Test

From `extension/`, run `npx.cmd playwright install chromium --no-shell` once, then `npm.cmd test`. The test builds the extension and uses a temporary Chromium profile. Screenshots go to ignored `test-output/`. See [QA results](docs/qa-report.md) for scope and limitations.

## Project layout

| Path | Purpose |
| --- | --- |
| `extension/public/` | Static extension assets |
| `extension/src/` | Side panel, components, background logic, services, hooks, types and styles |
| `backend/app/` | API routes, services, model providers, data models, database access and integrations |
| `tests/fixtures/` | Synthetic learning materials for repeatable tests |
| `docs/` | Feasibility findings and design notes |

Keep credentials and personal lecture materials outside the repository. Remove each `.gitkeep` when its directory gains a tracked file.
