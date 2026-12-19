import { Component, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Library } from '../components/Library'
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
  X,
} from 'lucide-react'
import {
  blank,
  download,
  key,
  markdown,
  restore,
  save,
  selectFiles,
  type Session,
} from '../services/session'
import '../styles/panel.css'

const titles = ['New session', 'Capture notes', 'Review inputs', 'Your draft']
const fields = [
  ['course', 'Course', 'Docker Lab', BookOpen],
  ['section', 'Section', '02 · Networking', Layers],
  ['lecture', 'Lecture', 'Publishing container ports', FileText],
  ['url', 'Lecture URL', 'https://…', Link2],
] as const

function Panel() {
  const [s, set] = useState(restore)
  const [busy, loading] = useState(false)
  const [error, warn] = useState('')
  const [saved, mark] = useState(true)
  const [stale, conflict] = useState(false)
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

  function update(patch: Partial<Session>) {
    if (changed.current) return
    const inputsChanged = [...fields.map(([name]) => name), 'files', 'notes'].some(
      (name) => name in patch,
    )
    const next = patch === blank ? blank : { ...s, ...patch }
    if (inputsChanged && s.draft) next.outdated = true
    set(next)
    warn('')
    try {
      save(next)
      mark(true)
    } catch {
      mark(false)
    }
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
    if (step === 0 && fields.some(([key]) => !s[key].trim())) return warn('Complete all four fields.')
    if (step === 1 && s.notes.some((n) => n.time && !n.body.trim()))
      return warn('Add a note for each timestamp.')
    if (step === 1 && !s.notes.some((n) => n.body.trim()) && !s.files.length)
      return warn('Add a note or a file to continue.')
    if (step === 2) {
      if (!s.notes.some((n) => n.body.trim()) && !s.files.length)
        return warn('Go back and add a note or file.')
      if (s.draft && !confirm('Replace your draft with these inputs? Manual edits will be lost.')) return
      update({ step: 3, draft: markdown(s), outdated: false })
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
        <Library session={s} disabled={busy || stale} onOpen={update} />
        <span className="ml-auto flex items-center gap-1 text-xs">
          <LockKeyhole size={12} /> Local only
        </span>
      </header>
      <div className="flex gap-1 my-3" aria-hidden="true">
        {titles.map((t, i) => (
          <i key={t} className={i <= step ? 'active' : ''} />
        ))}
      </div>
      <div className="flex items-center justify-between">
        <small>STEP 0{step + 1} / 04</small>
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
          {s.draft && <button onClick={exportDraft}>Export this copy</button>}
          <button onClick={() => location.reload()}>Reload session</button>
        </section>
      )}
      {!saved && (
        <p role="alert">Local save failed. Export your work before closing. Try removing a file.</p>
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
                    maxLength={key === 'url' ? 2048 : 160}
                    pattern={key === 'url' ? 'https?://.+' : undefined}
                    placeholder={hint}
                    value={s[key]}
                    onChange={(e) => update({ [key]: e.target.value })}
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
                          maxLength={10}
                          pattern="([0-9]+:)?[0-5]?[0-9]:[0-5][0-9]"
                          title="Use mm:ss or hh:mm:ss"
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
                        maxLength={20000}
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
                onClick={() => update({ notes: [...s.notes, { time: '', body: '' }] })}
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
                Permitted files only · 6 files, 1 MB total. Text and code up to 64 KB each. Images and
                PDFs export as filenames.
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
              Only your notes and text files go into the draft in full. No AI or web research runs here.
            </p>
          )}
          {step === 3 && (
            <label>
              Draft{' '}
              <span className="editing" aria-hidden="true">
                Editing
              </span>
              <textarea
                className="editor"
                value={s.draft}
                onChange={(e) => update({ draft: e.target.value })}
              />
            </label>
          )}
        </fieldset>
      </form>
      {!stale && (
        <div className="dock">
          {error && <p role="alert">{error}</p>}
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
          <button form="session" className="primary" disabled={busy || (step === 3 && !s.draft.trim())}>
            {['Start session', 'Preview inputs', 'Create draft', 'Export Markdown'][step]}
            {step === 3 ? <Download /> : <ArrowRight />}
          </button>
          <footer>
            <span role="status" className={saved ? 'saved' : 'unsaved'}>
              {saved ? (
                <>
                  <Check /> {s === blank ? 'Autosave on' : 'Saved in Chrome'}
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
                  update(blank)
              }}
            >
              Clear session
            </button>
          </footer>
        </div>
      )}
    </main>
  )
}

class LocalPanel extends Component<{ children: React.ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <main role="alert">Cannot read the local session. Reopen the panel or check browser storage.</main>
    ) : (
      this.props.children
    )
  }
}

createRoot(document.getElementById('root')!).render(
  <LocalPanel>
    <Panel />
  </LocalPanel>,
)
