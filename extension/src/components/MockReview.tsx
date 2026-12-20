import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { choices, payload, generate, addition, excerpt } from '../services/generation'
import { mock } from '../services/mock'
import {
  hosted,
  model,
  destination,
  selectionError,
  ProviderError,
  Quota,
} from '../services/hosted'
import { limits } from '../services/limits'
import type { Session } from '../services/session'

type Props = {
  session: Session
  close: () => void
  accept: (draft: string) => void
}

// Mounted for one immutable session revision only. Neither jobs nor proposals are stored.
export function MockReview({ session, close, accept }: Props) {
  const [options] = useState(() => choices(session))
  const [selected, select] = useState(new Set<number>())
  const inputs = payload(options, selected)
  const [groq, chooseGroq] = useState(false)
  const [reviewing, review] = useState(false)
  const [retryAt, queue] = useState(0)
  const issue = groq ? selectionError(inputs) : ''
  const waiting = groq && retryAt > Date.now()
  useEffect(() => {
    if (!retryAt) return
    const timer = window.setInterval(() => {
      if (Date.now() >= retryAt) {
        queue(0)
        notify((current) =>
          current === 'Quota reached.' ? 'Eligible to retry. Review and confirm again.' : current,
        )
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [retryAt])
  const request = useRef<AbortController | null>(null)
  const [running, setRunning] = useState(false)
  const [message, notify] = useState('')
  const [proposal, propose] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const action = useRef<HTMLButtonElement>(null)
  const tooLong = proposal && Array.from(session.draft + proposal).length > limits.draft

  function invalidate() {
    request.current?.abort()
    request.current = null
  }
  useLayoutEffect(() => {
    heading.current?.focus()
    return invalidate
  }, [])
  useLayoutEffect(() => {
    if (proposal || reviewing) heading.current?.focus()
    else if (running || message) action.current?.focus()
  }, [running, message, proposal, reviewing])

  function reset(status = '') {
    invalidate()
    review(false)
    setRunning(false)
    propose('')
    notify(status)
  }

  async function run() {
    if (request.current || !inputs.length || issue || waiting || (groq && !reviewing)) return
    review(false)
    const job = new AbortController()
    request.current = job
    setRunning(true)
    notify('')
    try {
      const response = await generate(groq ? hosted : mock, inputs, job.signal, groq ? 15000 : 8000)
      if (request.current === job) propose(addition(response, groq))
    } catch (error) {
      if (request.current !== job) return
      if (error instanceof Quota) {
        queue(error.retryAt)
        reset('Quota reached.')
      } else if (groq) {
        reset(
          error instanceof ProviderError
            ? error.message
            : 'No verified response. Check the local server before retrying. Nothing was replayed.',
        )
      } else
        reset(
          error instanceof DOMException && error.name === 'TimeoutError'
            ? 'Simulation timed out.'
            : 'Could not validate the simulation.',
        )
    } finally {
      if (request.current === job) setRunning(false)
    }
  }

  return (
    <section className="mock" aria-label="Study suggestions">
      <div className="flex items-center gap-2">
        <Sparkles size={16} />
        <small>{groq ? 'GROQ · TEST ONLY' : 'SIMULATED · OFFLINE'}</small>
        <button type="button" className="ml-auto" onClick={close}>
          Close
        </button>
      </div>
      <h2 tabIndex={-1} ref={heading}>
        {proposal ? 'Compare drafts' : reviewing ? 'Confirm this request' : 'Choose inputs'}
      </h2>
      {!proposal ? (
        <>
          <div className="modes" role="group" aria-label="Provider">
            {[false, true].map((value) => (
              <button
                type="button"
                key={String(value)}
                aria-pressed={groq === value}
                onClick={() => {
                  if (groq !== value) {
                    reset()
                    chooseGroq(value)
                  }
                }}
              >
                {value ? 'Groq preview' : 'Local mock'}
              </button>
            ))}
          </div>
          {groq && (
            <div className="privacy">
              <strong>{destination}</strong>
              <code className="block">{model}</code>
              <p>
                Live calls are off. Confirming sends selected text to your local FastAPI server for
                a transport test only.
              </p>
              <p>
                With live access, Groq could retain text for up to 30 days for abuse monitoring.
                Cancellation may not stop processing.
              </p>
            </div>
          )}
          <p>
            Select permitted text only. Leave out credentials and private links. Editing your draft
            resets this review.
          </p>
          {options.map(({ label, input, reason }, i) => (
            <label key={i}>
              <input
                type="checkbox"
                disabled={!input}
                checked={selected.has(i)}
                onChange={(event) => {
                  reset()
                  const next = new Set(selected)
                  if (event.target.checked) next.add(i)
                  else next.delete(i)
                  select(next)
                }}
              />
              <span>
                {label}
                {reason && <span className="muted"> · {reason}</span>}
                {input && (
                  <span className="block muted font-normal">{excerpt(input.text, 48, '…')}</span>
                )}
              </span>
            </label>
          ))}
          {inputs.length > 0 && (
            <>
              <h3>{groq ? 'Exact selected text' : 'Exact mock input'}</h3>
              <pre className="payload" tabIndex={0}>
                {JSON.stringify(inputs, null, 2)}
              </pre>
            </>
          )}
          {issue && <p role="alert">{issue}</p>}
          <p role="status">
            {running
              ? groq
                ? 'Checking local transport…'
                : 'Simulating locally…'
              : waiting
                ? 'Queued locally. Review again after ' +
                  new Date(retryAt).toLocaleString() +
                  '. No automatic retry.'
                : message}
          </p>
          {running ? (
            <button
              key="stop"
              type="button"
              ref={action}
              onClick={(event) => {
                if (event.detail < 2)
                  reset(groq ? 'Cancelled locally. No automatic retry.' : 'Simulation cancelled.')
              }}
            >
              {groq ? 'Cancel request' : 'Cancel simulation'}
            </button>
          ) : groq ? (
            <button
              type="button"
              className="primary"
              ref={action}
              key={reviewing ? 'confirm' : 'review'}
              disabled={!inputs.length || Boolean(issue) || waiting}
              onClick={(event) => {
                if (event.detail > 1) return
                if (reviewing) void run()
                else review(true)
              }}
            >
              {reviewing ? 'Confirm local test' : 'Review request'}
            </button>
          ) : (
            <button
              key="run"
              type="button"
              className="primary"
              ref={action}
              disabled={!inputs.length}
              onClick={run}
            >
              {message ? 'Retry simulation' : 'Run simulation'}
            </button>
          )}
        </>
      ) : (
        <>
          <h3>Current draft · unchanged</h3>
          <pre tabIndex={0}>{session.draft}</pre>
          <h3>Proposed addition</h3>
          <pre tabIndex={0} className="addition">
            {proposal.trimStart()}
          </pre>
          <p>
            Accept to append this text and replace your one browser backup with the current draft.
            SQLite stays unchanged.
          </p>
          {tooLong && <p role="alert">Shorten the draft before adding these notes.</p>}
          <button
            type="button"
            className="primary"
            disabled={Boolean(tooLong)}
            onClick={() => {
              if (!request.current || request.current.signal.aborted) return
              invalidate()
              accept(session.draft + proposal)
            }}
          >
            Accept addition
          </button>
          <button type="button" className="w-full" onClick={close}>
            Discard suggestion
          </button>
        </>
      )}
    </section>
  )
}
