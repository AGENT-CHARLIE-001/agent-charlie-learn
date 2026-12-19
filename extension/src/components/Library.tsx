import { useRef, useState } from 'react'
import { LibraryBig, X, RefreshCw, Trash2 } from 'lucide-react'
import * as library from '../services/library'
import { download, isEmpty, recoveryJSON, type Session } from '../services/session'

type Props = { session: Session; disabled: boolean; onOpen: (session: Session) => void }

export function Library({ session, disabled, onOpen }: Props) {
  const modal = useRef<HTMLDialogElement>(null)
  const [entries, setEntries] = useState<library.Entry[]>([])
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [offline, setOffline] = useState(false)
  const original = session.base?.url === session.url ? session.base : undefined
  const listed = entries.find((e) => e.url === session.url)
  const conflict = listed && (listed.id !== original?.id || listed.version !== original.version)
  const missing = original && !listed

  async function run(task: () => Promise<void>) {
    if (busy || disabled) return
    setBusy(true)
    setStatus('')
    setError('')
    setOffline(false)
    try {
      await task()
    } catch (e) {
      setReady(false)
      setOffline(e instanceof library.Offline)
      setError(e instanceof Error ? e.message : 'Refresh to retry.')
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

  function saved(entry: library.Entry, rows: library.Entry[], message: string) {
    const { id, version, url } = entry
    onOpen({ ...session, base: { id, version, url }, dirty: false })
    setEntries([entry, ...rows.filter((e) => e.id !== id)])
    setStatus(message)
  }

  function save() {
    if (
      missing &&
      !confirm('This library entry was deleted. Create a new record from your browser copy?')
    )
      return
    if (
      !conflict &&
      listed &&
      !confirm('Replace the library copy of “' + listed.lecture + '” with this session?')
    )
      return
    void run(async () => {
      if (conflict) {
        const expected = original
          ? listed.id === original.id && listed.version === original.version + 1
          : listed.version === 1
        if (!(await library.matches(session, listed))) setError('Copies differ. No changes saved.')
        else if (expected) saved(listed, entries, 'Verified an identical library copy. No write needed.')
        else
          setError('Matching content, but the record or version changed. Open the saved copy to resume.')
        return
      }
      try {
        const result = await library.save(session, listed ? original : undefined)
        saved(result, entries, 'Saved to SQLite')
      } catch (e) {
        if (!(e instanceof library.UnknownWrite)) throw e
        try {
          const rows = await library.list()
          setEntries(rows)
          const after = rows.find((row) => row.url === session.url)
          const expected =
            after &&
            (listed
              ? after.id === listed.id && [listed.version, listed.version + 1].includes(after.version)
              : after.version === 1)
          if (expected && (await library.matches(session, after)))
            saved(after, rows, 'Save verified after a lost response.')
          else
            setError(
              'Save unconfirmed. The library does not match this draft. Review both copies before retrying.',
            )
        } catch {
          throw Error('Save unconfirmed. Reconnect and refresh to compare copies before retrying.')
        }
      }
    })
  }

  function load(entry: library.Entry) {
    if (
      !isEmpty(session) &&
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
      try {
        await library.remove(entry)
        setEntries(entries.filter((item) => item.id !== entry.id))
        setStatus('Library copy deleted')
      } catch (e) {
        if (!(e instanceof library.UnknownWrite)) throw e
        let rows
        try {
          rows = await library.list()
        } catch {
          throw Error('Deletion unconfirmed. Reconnect and refresh before retrying.')
        }
        setEntries(rows)
        if (rows.some((row) => row.id === entry.id)) {
          setError('Deletion unconfirmed. Review the current version before deleting again.')
          return
        }
        setStatus('Deletion verified after a lost response.')
      }
      if (session.base?.id === entry.id) onOpen({ ...session, dirty: true })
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
            {offline && (
              <>
                <p>Run from the project folder in PowerShell</p>
                <code>
                  {'.\\backend\\.venv\\Scripts\\python.exe -m backend.app.main --extension-id ' +
                    location.hostname}
                </code>
              </>
            )}
          </div>
        )}
        <div role="status">{busy ? 'Working…' : status}</div>
        {ready && !busy && !disabled && (
          <>
            {conflict && (
              <div role="alert">
                Library conflict.{' '}
                {original ? 'You opened v' + original.version + '.' : 'This URL is already saved.'}{' '}
                SQLite contains v{listed.version}. Keep a backup before opening it or use another URL to
                save separately.
                <button onClick={() => download(recoveryJSON(session), true)}>
                  Download browser copy
                </button>
              </div>
            )}
            {missing && (
              <p role="alert">The library copy was deleted. Your browser copy is still available.</p>
            )}
            {session.step === 3 && session.draft.trim() && !session.outdated ? (
              <button className="primary" onClick={save}>
                {conflict ? 'Compare copies' : missing ? 'Save as new lecture' : 'Save to library'}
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
                <p>{entry.url}</p>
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
