import { Component, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Library } from '../components/Library'
import { MockReview } from '../components/MockReview'
import { CodePreview, ImagePreview } from '../components/Preview'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Download,
  FileText,
  Layers,
  Link2,
  LockKeyhole,
  Paperclip,
  Plus,
  Sparkles,
  X,
} from 'lucide-react'
import {
  freshSession,
  isEmpty,
  edit,
  rebuild,
  undo,
  recoveryJSON,
  download,
  key,
  restore,
  save,
  selectFiles,
  type Session,
} from '../services/session'
import { limits, timestampPattern, validateUrl } from '../services/limits'
import '../styles/panel.css'

const titles = ['New session', 'Capture notes', 'Review inputs', 'Your draft']
const fields = [
  ['course', 'Course', 'Docker Lab', BookOpen],
  ['section', 'Section', '02 · Networking', Layers],
  ['lecture', 'Lecture', 'Publishing container ports', FileText],
  ['url', 'Lecture URL', 'https://…', Link2],
] as const

function Panel({ initial }: { initial: Session }) {
  const [s, set] = useState(initial)
  const [busy, loading] = useState(false)
  const [error, warn] = useState('')
  const [saved, mark] = useState(true)
  const [stale, conflict] = useState(false)
  const [review, setReview] = useState<Session | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const editor = useRef<HTMLTextAreaElement>(null)
  const revision = useRef(initial)
  const changed = useRef(false)
  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === key || event.key === null) {
        changed.current = true
        conflict(true)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  const title = useRef<HTMLHeadingElement>(null)
  const step = s.step
  useEffect(() => {
    title.current?.focus()
    window.scrollTo(0, 0)
  }, [step])

  function commit(next: Session, requireBackup = false) {
    if (changed.current) return
    warn('')
    try {
      save(next)
      mark(true)
    } catch {
      mark(false)
      if (requireBackup) {
        warn(
          'Could not store the backup. Your draft is unchanged. Download it before trying again.',
        )
        return
      }
    }
    revision.current = next
    setReview(null)
    set(next)
  }

  function accept(draft: string) {
    if (changed.current || revision.current !== s || review !== s) return
    // A storage event may still be queued when the user presses Accept.
    try {
      if (JSON.stringify(restore()) !== JSON.stringify(s)) {
        changed.current = true
        conflict(true)
        return
      }
    } catch {
      changed.current = true
      conflict(true)
      return
    }
    commit({ ...s, draft, previous: { draft: s.draft, outdated: s.outdated }, dirty: true }, true)
    requestAnimationFrame(() => {
      const area = editor.current
      if (area && revision.current.draft === draft) {
        area.focus()
        area.setSelectionRange(draft.length, draft.length)
        area.scrollTop = area.scrollHeight
      }
    })
  }

  function update(patch: Partial<ReturnType<typeof freshSession>>) {
    commit(edit(s, patch))
  }

  async function attach(files: File[]) {
    loading(true)
    try {
      update({ files: await selectFiles(s.files, files) })
    } catch (e) {
      warn(e instanceof Error ? e.message : 'Unable to read file.')
    } finally {
      loading(false)
    }
  }

  function exportDraft() {
    if (
      s.outdated &&
      !confirm('Export the existing draft? It may omit new notes or include removed files.')
    )
      return
    download(s.draft)
  }

  function proceed() {
    if (step === 0 && fields.some(([key]) => !s[key].trim()))
      return warn('Complete all four fields.')
    if (step === 0) {
      try {
        validateUrl(s.url)
      } catch (e) {
        return warn((e as Error).message)
      }
      if ([s.course, s.section, s.lecture].some((text) => Array.from(text).length > limits.title))
        return warn('Shorten each title to 160 characters or fewer.')
    }
    if (
      step === 1 &&
      (s.notes.length > limits.notes ||
        s.notes.some((n) => Array.from(n.body).length > limits.body))
    )
      return warn('Use up to 500 notes with 20,000 characters each.')
    if (step === 1 && s.notes.some((n) => n.time && !n.body.trim()))
      return warn('Add a note for each timestamp.')
    if (step === 1 && !s.notes.some((n) => n.body.trim()) && !s.files.length)
      return warn('Add a note or a file to continue.')
    if (step === 2) {
      if (!s.notes.some((n) => n.body.trim()) && !s.files.length)
        return warn('Go back and add a note or file.')
      if (
        s.draft &&
        !confirm('Rebuild from these inputs? The current draft becomes your one browser backup.')
      )
        return
      commit(rebuild(s), Boolean(s.draft))
    } else if (step === 3) exportDraft()
    else update({ step: step + 1 })
  }

  return (
    <main>
      <header className="flex items-center gap-2">
        <span className="brand">
          <BookOpen size={20} />
        </span>
        <strong>Charlie</strong>
        <Library session={s} disabled={busy || stale} onOpen={(session) => commit(session)} />
        <span className="ml-auto flex items-center gap-1 text-xs">
          <LockKeyhole size={12} /> Local only
        </span>
      </header>
      <div className="flex gap-1 my-3" aria-hidden="true">
        {titles.map((t, i) => (
          <i key={t} className={i <= step ? 'active' : ''} />
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-1">
        <small>STEP 0{step + 1} / 04</small>
        {saved && !stale && (
          <button
            type="button"
            className="backup"
            disabled={busy}
            onClick={() => download(recoveryJSON(s), true)}
          >
            <Download /> Backup session
          </button>
        )}
        {step > 0 && (
          <button disabled={busy || stale} onClick={() => update({ step: step - 1 })}>
            <ArrowLeft /> Back
          </button>
        )}
      </div>
      <h1 tabIndex={-1} ref={title}>
        {titles[step]}
      </h1>
      {step === 0 ? (
        <p>Enter the lesson details to start taking notes.</p>
      ) : (
        <section>
          <small>
            {s.course} / {s.section}
          </small>
          <h2>{s.lecture}</h2>
          {step === 2 && <p>{s.url}</p>}
        </section>
      )}
      {stale && (
        <section role="alert">
          This session changed in another window. Copy any unsaved work before reloading.
          <button onClick={() => download(recoveryJSON(s), true)}>Download recovery JSON</button>
          {s.draft && <button onClick={exportDraft}>Export this copy</button>}
          <button onClick={() => location.reload()}>Reload session</button>
        </section>
      )}
      <form
        id="session"
        onSubmit={(e) => {
          e.preventDefault()
          proceed()
        }}
      >
        <fieldset disabled={busy || stale}>
          {step === 0 &&
            fields.map(([key, label, hint, Icon]) => (
              <label key={key}>
                {label}
                <span className="field">
                  <Icon />
                  <input
                    required
                    type={key === 'url' ? 'url' : 'text'}
                    pattern={key === 'url' ? 'https?://.+' : undefined}
                    placeholder={hint}
                    value={s[key]}
                    onChange={(e) => {
                      const value = e.target.value
                      if (key === 'url' && value.includes('@')) {
                        try {
                          const parsed = new URL(value)
                          if (parsed.username || parsed.password)
                            return warn('Remove the username and password from the lecture URL.')
                        } catch {
                          // Partial URLs are validated when the user starts the session.
                        }
                      }
                      update({ [key]: value })
                    }}
                  />
                </span>
              </label>
            ))}
          {step === 1 && (
            <>
              {s.notes.map((note, i) => {
                function edit(key: 'time' | 'body', value: string) {
                  update({ notes: s.notes.map((n, j) => (j === i ? { ...n, [key]: value } : n)) })
                }
                return (
                  <div key={i}>
                    <div className="flex items-end justify-between gap-2">
                      <label>
                        Timestamp
                        <input
                          value={note.time}
                          placeholder="mm:ss"
                          maxLength={limits.time}
                          pattern={timestampPattern.source}
                          title="Use digits 0–9 in mm:ss or hh:mm:ss, or leave blank"
                          onChange={(e) => edit('time', e.target.value)}
                        />
                      </label>
                      {s.notes.length > 1 && (
                        <button
                          type="button"
                          aria-label={'Remove note ' + (i + 1)}
                          onClick={() => update({ notes: s.notes.filter((_, j) => j !== i) })}
                        >
                          <X />
                        </button>
                      )}
                    </div>
                    <label>
                      Personal notes
                      <textarea
                        rows={4}
                        placeholder="What clicked? What’s still unclear?"
                        required={!!note.time}
                        value={note.body}
                        onChange={(e) => edit('body', e.target.value)}
                      />
                    </label>
                  </div>
                )
              })}
              <button
                type="button"
                onClick={() =>
                  s.notes.length >= limits.notes
                    ? warn('The limit is 500 notes. Edit an existing note.')
                    : update({ notes: [...s.notes, { time: '', body: '' }] })
                }
              >
                <Plus /> Add note
              </button>
              <label className="picker">
                <Paperclip />
                {busy ? 'Reading…' : 'Choose files'}
                <input
                  type="file"
                  multiple
                  onChange={(e) => {
                    void attach(Array.from(e.target.files ?? []))
                    e.target.value = ''
                  }}
                />
              </label>
              <p>
                Permitted files only · 6 files, 1 MB total. Text and code up to 64 KB each. Images
                and PDFs export as filenames.
              </p>
            </>
          )}
          {step === 2 &&
            s.notes.map(
              (n, i) =>
                n.body.trim() && (
                  <section key={i}>
                    <small>{n.time || 'Note'}</small>
                    <div className="whitespace-pre-wrap">{n.body}</div>
                  </section>
                ),
            )}
          {(step === 1 || step === 2) &&
            s.files.map((f, i) => (
              <section key={f.name}>
                <div className="flex justify-between items-center gap-2">
                  <strong>{f.name}</strong>
                  <button
                    type="button"
                    aria-label={'Remove ' + f.name}
                    onClick={() => update({ files: s.files.filter((_, j) => j !== i) })}
                  >
                    <X />
                  </button>
                </div>
                <p>
                  {f.size} bytes{' '}
                  {f.image ? '· Image' : f.text === undefined ? '· PDF name only' : '· Text'}
                </p>
                {step === 2 && f.image && <ImagePreview name={f.name} src={f.image} />}
                {step === 2 && f.text !== undefined && <CodePreview name={f.name} text={f.text} />}
              </section>
            ))}
          {step === 2 && (
            <p>
              Only your notes and text files go into the draft in full. No AI or web research runs
              here.
            </p>
          )}
          {step === 3 &&
            !stale &&
            saved &&
            !s.outdated &&
            (review === s ? (
              <MockReview
                session={s}
                accept={accept}
                close={() => {
                  setReview(null)
                  requestAnimationFrame(() => trigger.current?.focus())
                }}
              />
            ) : (
              <button
                type="button"
                className="simulate"
                ref={trigger}
                disabled={!s.draft.trim()}
                onClick={() => setReview(s)}
              >
                <Sparkles /> Simulate explanation
              </button>
            ))}
          {step === 3 && (
            <label>
              Draft{' '}
              <span className="editing" aria-hidden="true">
                Editing
              </span>
              <textarea
                ref={editor}
                className="editor"
                value={s.draft}
                onChange={(e) => update({ draft: e.target.value })}
              />
            </label>
          )}
          {step === 3 && s.previous && (
            <button
              type="button"
              onClick={() => {
                if (confirm('Restore the previous draft? Your current text becomes the backup.'))
                  commit(undo(s), true)
              }}
            >
              Restore previous draft
            </button>
          )}
        </fieldset>
      </form>
      {!stale && (
        <div className="dock">
          {!saved && (
            <div className="recovery" role="alert">
              <strong>Chrome could not save this session.</strong>
              <p>{error || 'Keep this panel open. Retry or download your work now.'}</p>
              <div className="flex flex-wrap justify-between">
                <button onClick={() => commit(s)}>Retry save</button>
                <button onClick={() => download(recoveryJSON(s), true)}>
                  Download recovery JSON
                </button>
              </div>
            </div>
          )}
          {saved && error && <p role="alert">{error}</p>}
          {step === 3 &&
            s.draft.length > limits.draft &&
            Array.from(s.draft).length > limits.draft && (
              <p role="alert">Shorten the draft to 1,500,000 characters before saving to SQLite.</p>
            )}
          {s.outdated && s.draft && (
            <div className="warning" role="status">
              <strong>Inputs changed</strong>
              <p>Your draft may omit edits or include removed files.</p>
              {step === 3 && (
                <button onClick={() => update({ step: 2 })}>
                  Review changes <ArrowRight />
                </button>
              )}
            </div>
          )}
          <button
            form="session"
            className="primary"
            disabled={busy || (step === 3 && !s.draft.trim())}
          >
            {['Start session', 'Preview inputs', 'Create draft', 'Export Markdown'][step]}
            {step === 3 ? <Download /> : <ArrowRight />}
          </button>
          <footer>
            <span role="status" className={saved ? 'saved' : 'unsaved'}>
              {saved ? (
                <>
                  <Check /> {isEmpty(s) ? 'Autosave on' : 'Saved in Chrome'}
                </>
              ) : (
                'Unsaved changes'
              )}
            </span>
            {s.draft && step !== 3 && (
              <button disabled={busy} onClick={() => update({ step: 3 })}>
                Resume draft
              </button>
            )}
            <button
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    'Clear this browser session, including files and draft? Saved library copies will remain.',
                  )
                )
                  commit(freshSession(), true)
              }}
            >
              Clear session
            </button>
          </footer>
          {s.draft && (
            <p className="sync">
              {s.base && !s.dirty && s.base.url === s.url
                ? 'Last synced with SQLite · v' + s.base.version
                : 'Not saved to SQLite'}
            </p>
          )}
        </div>
      )}
    </main>
  )
}

function DamagedSession() {
  const [error, setError] = useState('')
  const [original] = useState(() => {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  })
  function reset() {
    if (
      !confirm(
        'Reset this unreadable browser session? Download the original first. SQLite copies are separate.',
      )
    )
      return
    try {
      if (localStorage.getItem(key) !== original)
        return setError('The session changed in another window. Retry before resetting.')
      localStorage.removeItem(key)
      location.reload()
    } catch {
      setError('Reset failed. Check browser storage access.')
    }
  }
  return (
    <main>
      <small>CHARLIE / RECOVERY</small>
      <h1>Session unavailable</h1>
      <p role="alert">
        {error || 'Chrome could not read the active session. Your SQLite library is separate.'}
      </p>
      <section>
        <p>
          Download the original data before resetting. The file may need repair. Keep it private.
        </p>
        {original !== null && (
          <button onClick={() => download(original, true)}>Download recovery JSON</button>
        )}
        <button onClick={() => location.reload()}>Retry load</button>
        {original !== null && <button onClick={reset}>Reset session</button>}
      </section>
      <p>After a reset, open Library to recover saved lectures.</p>
    </main>
  )
}

class LocalPanel extends Component<{ children: React.ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <DamagedSession /> : this.props.children
  }
}

function start() {
  try {
    return <Panel initial={restore()} />
  } catch {
    // JSON parser messages can contain private lecture text. Do not log the exception.
    return <DamagedSession />
  }
}

createRoot(document.getElementById('root')!).render(<LocalPanel>{start()}</LocalPanel>)
