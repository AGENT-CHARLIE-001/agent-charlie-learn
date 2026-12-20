# Local lecture library and provider preview

One Windows user, one database and one allowed extension origin per server process. From the project root run the command displayed by **Library** when disconnected. It invokes `backend.app.main --extension-id <32 lowercase letters a–p>` with the project Python environment. No provider credentials, account, login or cloud services are involved.

## Boundary

Uvicorn binds to `127.0.0.1:8765`. Chrome host access covers HTTP loopback at that address across ports. Extension CSP and the client restrict connections to port 8765. No redirects, cookies, wildcard CORS or web page integration. Each request uses POST, JSON, an exact Chrome extension Origin, a matching Host and `X-Charlie: library-v1`. Access logs and interactive API docs are off.

These checks separate browser origins. The extension ID is public. Local programs can impersonate the client or server, and processes with filesystem access can read the database. Use only on a trusted machine. Do not expose this API to a LAN or deploy it as a shared service. Multi-user deployment would require authentication and per-user ownership checks.

## Provider preview

Both endpoints use the same loopback, Host, Origin, JSON and custom header checks as the library. No database access is required by these handlers. The CLI creates a disabled provider. An enabled test instance also requires an injected HTTPX mock transport and a separate server authorization callback. The browser cannot configure either. The test server approves only a fixed synthetic selection. Origin and a confirmation flag alone cannot authenticate a local process. There is no live transport or credential path. A separately approved live trial requires a trusted, one-use local authorization mechanism and free-tier verification first.

- `POST /generate` accepts only a fresh UUID `id`, literal `confirmed: true`, model `openai/gpt-oss-20b` and 1–12 inputs containing only `kind` (note or code) and `text`. The body limit is 9,000 bytes and compact input JSON is limited to 8,192 UTF-8 bytes. The panel and server reject common private markers heuristically. Metadata, filenames, IDs, history and browser state never enter the provider messages.
- The adapter prepares one request to the fixed [Groq endpoint](https://console.groq.com/docs/api-reference) with a static instruction, the input array, strict JSON schema and 1,024 completion token ceiling. No redirects, proxies, tools, fallback models or automatic retries. It requires a complete single choice from the selected model, a 32,768-byte response ceiling and exactly three nonblank Unicode fields (`summary`, `explanation`, `practice`), each at most 1,024 UTF-16 units. The panel validates again, labels the test, leaves research pending and checks the combined draft against the existing 1,500,000-character limit.
- `POST /cancel` accepts only the request ID within 128 bytes. HTTP 200 with `{"cancelled":true}` acknowledges a matching active job. An unknown ID returns false. When cancellation takes effect, the original connected `/generate` request returns HTTP 499 with `{"detail":"Generation cancelled"}`. A detected disconnect follows the same cleanup and status path, although the disconnected caller cannot read the response. An aborted browser fetch cannot reliably observe it either. The panel explicitly requests cancellation and ignores late results.
- Cancellation is best effort. The server deadline is 12 seconds and the panel deadline is 15 seconds. The server permits one active job and remembers the last 256 admitted IDs in memory.
- Statuses include 403 for denied authorization, 409 for duplicate or busy, 413/422 for invalid input, 429 with integer Retry-After seconds (60 by default), 499 for cancelled work, 502 for upstream or validation failure, 503 for disabled or missing configuration and 504 for timeout. No upstream response text is returned on failure. Cooldown is process-local and selection is panel-local. Neither is a persistent task queue. Only a new user confirmation can retry.

## Requests

| Path | JSON body | Result |
| --- | --- | --- |
| /list | `{}` | All summaries, latest updates first |
| /open | `{id}` | `{id, version, session}` from a single SQLite read |
| /save | `{session, replace?: {id, version}}` | Created or updated summary |
| /delete | `{id, version}` | `{"deleted":true}` |

Summaries include id, exact URL, version, UTC update time, course, section and lecture. A session contains those four lecture fields, timestamp/body notes, file entries (name, size, optional text or image data URL), nonempty Markdown draft, step 3 and outdated false. PDF bytes are excluded. The client stores no new library copy until the user chooses Save. An existing browser session needs confirmation before loading a saved record.

The original URL is the unique key. For example, `https://example.invalid/lecture`, `https://example.invalid/lecture?t=68` and `https://example.invalid/lecture#part-1` are three separate records. Validation preserves the supplied string. No migration merges or rewrites URLs. Choose a stable URL without private parameters. A new URL requires a fresh save and cannot replace another record using the original ID.

## Revisions and recovery

Phase 4.0 adds no endpoints or schema changes. Simulation requests, selections and pending suggestions live only in the panel. Acceptance writes the Markdown and previous draft together in Chrome, retains the editing base and marks the draft unsaved to SQLite. An explicit library save sends the accepted Markdown as part of the existing snapshot.

Upgrade the browser and server together. The expanded open response carries the editing base. Keep it through browser reloads and list refreshes. Only the session snapshot goes into SQLite. Browser recovery state and previous drafts stay in the browser.

An identical create returns the existing summary. Replacing different content needs confirmation and the original ID and version checked inside the write transaction. A replacement retry with identical content returns the same summary for the specified version or its immediate successor. Other mismatches, including a removed and recreated record with a different ID, return 409. A delete also requires a matching ID and version.

After a lost response, read the list again. For a save, inspect the current snapshot and reconcile the full content, URL, ID where known and expected version before retrying. For a delete, check whether the original ID is absent. Never use the new list version to silently overwrite or delete changed data. A repeated delete of a missing ID returns 409. The client waits five seconds and SQLite waits up to two seconds for a lock.

## Validation

On writes, a timestamp may be empty or use ASCII digits in `mm:ss` or `hh:mm:ss` form. Minutes allow one or two digits (0–59), seconds require two (00–59), and optional hours use one or more digits within the overall length limit. A mixed-digit value such as `01:0२` returns HTTP 422. Reading a previously accepted SQLite value preserves its exact text. Rejected writes leave the payload and version unchanged.

The serialized JSON body, including the replacement descriptor, may use at most 4,500,000 UTF-8 bytes. The overall request limit wins. There is no per-user rate quota. Character limits count Unicode code points.

| Field | Limit |
| --- | --- |
| Course, section, lecture | 1–160 characters each, nonblank |
| URL | 2,048 characters, lowercase HTTP or HTTPS scheme without credentials |
| Notes | 1–500 entries, 20,000 characters per body and 10 per optional timestamp |
| Draft | 1–1,500,000 characters, nonblank |
| Attachments | Up to six files totaling 1,000,000 reported bytes, filenames of 1–255 characters |
| Text and images | 64,000 UTF-8 bytes per text file, 1,400,000 characters per image data URI |

Errors use 403 for request boundary failures, 404 for missing records, 409 for conflicts, 413 for request size, 415 for content type, 422 for invalid data and 503 for unavailable or unreadable records. Validation responses expose a fixed field label such as `{"error":422,"field":"notes"}` without returning submitted values. Text attachments previously accepted by character count remain readable. Reduce oversized text before saving again.

## Retention and rollback

The server creates schema version 1 on first use and rejects unknown versions. Set the optional process environment variable `CHARLIE_DB` to a private absolute file path for a separate library. The server does not read .env files. Stop the server before copying the SQLite file to private backup storage. Keep backups outside Git. To roll back, stop the server, preserve the current file, restore a matching database backup and start the matching application version. The extension can still operate offline.

Records persist until deleted. Deletion is logical and does not erase exports, backups or the active Chrome copy. Markdown export omits binary files. Keep original assets independently.
