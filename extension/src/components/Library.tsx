import { useRef, useState } from 'react'
import { LibraryBig, X, RefreshCw, Trash2 } from 'lucide-react'
import * as library from '../services/library'
import { blank, type Session } from '../services/session'

type Props = { session: Session; disabled: boolean; onOpen: (session: Session) => void }

export function Library({ session, disabled, onOpen }: Props) {
  const modal = useRef<HTMLDialogElement>(null)
  const [entries, setEntries] = useState<library.Entry[]>([])
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  async function run(task: () => Promise<void>) {
    if (busy || disabled) return
    setBusy(true)
    setStatus('')
    setError('')
    try {
      await task()
    } catch (e) {
      setReady(false)
      setError(
        e instanceof TypeError || e instanceof DOMException
          ? 'Cannot reach the local library. Start the server, then refresh. Your browser session is unchanged.'
          : e instanceof Error
            ? e.message
            : 'Refresh to retry.',
      )
    } finally {
      setBusy(false)
    }
  }

  function refresh() {
    void run(async () => {
      setEntries(await library.list())
      setReady(true)
    })
  }

  function save() {
    const previous = entries.find((item) => item.url === session.url)
    if (
      previous &&
      !confirm('Replace the library copy of “' + previous.lecture + '” with this session?')
    )
      return
    void run(async () => {
      const saved = await library.save(session, previous)
      setEntries([saved, ...entries.filter((item) => item.id !== saved.id)])
      setStatus('Saved to SQLite')
    })
  }

  function load(entry: library.Entry) {
    if (
      session !== blank &&
      !confirm(
        'Replace the active browser session with this library copy? Export or save any edits first.',
      )
    )
      return
    void run(async () => {
      const snapshot = await library.open(entry)
      onOpen(snapshot)
      modal.current?.close()
    })
  }

  function remove(entry: library.Entry) {
    if (!confirm('Delete “' + entry.lecture + '” from SQLite? The browser session will stay open.'))
      return
    void run(async () => {
      await library.remove(entry)
      setEntries(entries.filter((item) => item.id !== entry.id))
      setStatus('Library copy deleted')
    })
  }

  return (
    <>
      <button
        className="library-trigger"
        disabled={disabled}
        onClick={() => {
          modal.current?.showModal()
          refresh()
        }}
      >
        <LibraryBig /> Library
      </button>
      <dialog
        ref={modal}
        className="library"
        aria-label="Local library"
        onCancel={(e) => {
          if (busy) e.preventDefault()
        }}
      >
        <div className="flex gap-2 items-center">
          <h2>Local library</h2>
          <button
            className="ml-auto"
            disabled={busy || disabled}
            aria-label="Refresh library"
            onClick={refresh}
          >
            <RefreshCw />
          </button>
          <button aria-label="Close library" disabled={busy} onClick={() => modal.current?.close()}>
            <X />
          </button>
        </div>
        <p>
          Chrome autosaves your active session. Save a separate copy on this PC with the draft, notes,
          text and images. PDFs keep only their name and size.
        </p>
        {disabled && <p role="alert">Close the library and reload the session.</p>}
        {error && (
          <div role="alert">
            {error}
            <p>Run from the project folder in PowerShell</p>
            <code>
              {'.\\backend\\.venv\\Scripts\\python.exe -m backend.app.main --extension-id ' +
                location.hostname}
            </code>
          </div>
        )}
        <div role="status">{busy ? 'Working…' : status}</div>
        {ready && !busy && !disabled && (
          <>
            {session.step === 3 && session.draft.trim() && !session.outdated ? (
              <button className="primary" onClick={save}>
                Save to library
              </button>
            ) : (
              <p>
                {session.outdated
                  ? 'Review changed inputs and rebuild before saving.'
                  : 'Open or create a draft to save it here.'}
              </p>
            )}
            <h3>Saved lectures · {entries.length}</h3>
            {entries.map((entry) => (
              <section key={entry.id}>
                <small>
                  {entry.course} / {entry.section}
                </small>
                <h2>{entry.lecture}</h2>
                <p>
                  {entry.updated} UTC · v{entry.version}
                </p>
                <div className="flex justify-between">
                  <button onClick={() => load(entry)}>Open lecture</button>
                  <button aria-label={'Delete ' + entry.lecture} onClick={() => remove(entry)}>
                    <Trash2 />
                  </button>
                </div>
              </section>
            ))}
          </>
        )}
      </dialog>
    </>
  )
}
