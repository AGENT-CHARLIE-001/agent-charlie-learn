# Local lecture library · 0.3.0

One Windows user, one database and one allowed extension origin per server process. From the project root run the command displayed by **Library** when disconnected. It invokes `backend.app.main --extension-id <32 lowercase letters a–p>` with the project Python environment. No provider credentials, account, login or cloud services are involved.

## Boundary

Uvicorn binds to `127.0.0.1:8765`. Chrome host access covers HTTP loopback at that address across ports. Extension CSP and the client restrict connections to port 8765. No redirects, cookies, wildcard CORS or web page integration. Each request uses POST, JSON, an exact Chrome extension Origin, a matching Host and `X-Charlie: library-v1`. Access logs and interactive API docs are off.

These checks separate browser origins. The extension ID is public. Local programs can impersonate the client or server, and processes with filesystem access can read the database. Use only on a trusted machine. Do not expose this API to a LAN or deploy it as a shared service. Multi-user deployment would require authentication and per-user ownership checks.

## Requests

| Path | JSON body | Result |
| --- | --- | --- |
| /list | `{}` | All summaries, latest updates first |
| /open | `{id}` | Complete saved session |
| /save | `{session, replace?: {id, version}}` | Created or updated summary |
| /delete | `{id, version}` | `{"deleted":true}` |

Summaries include id, exact URL, version, UTC update time, course, section and lecture. A session contains those four lecture fields, timestamp/body notes, file entries (name, size, optional text or image data URL), nonempty Markdown draft, step 3 and outdated false. PDF bytes are excluded. The client stores no new library copy until the user chooses Save. An existing browser session needs confirmation before loading a saved record.

An exact URL is unique. An identical save returns the existing summary. Different content requires confirmation in the UI and the current id and version in the write transaction. Concurrent updates or deletes return 409. After timeouts refresh before retrying because a write may have committed. A removed record cannot be updated with its old version. No background retries.

Limits are 4,500,000 request bytes, 500 notes of 20,000 characters each, 1,500,000 draft characters and six selected files totaling 1 MB. The overall request limit wins. There is no per-user rate quota. The client waits five seconds and SQLite waits up to two seconds for a lock. Errors use 403 for request boundary failures, 404 for missing records, 409 for conflicts, 413 for request size, 415 for content type, 422 for invalid data and 503 for database failures. Validation responses omit submitted values.

## Retention and rollback

The server creates schema version 1 on first use and rejects unknown versions. Set the optional process environment variable `CHARLIE_DB` to a private absolute file path for a separate library. The server does not read .env files. Stop the server before copying the SQLite file to private backup storage. Keep backups outside Git. To roll back, stop the server, preserve the current file, restore a matching database backup and start the matching application version. The extension can still operate offline.

Records persist until deleted. Deletion is logical and does not erase exports, backups or the active Chrome copy. Markdown export omits binary files. Keep original assets independently.
