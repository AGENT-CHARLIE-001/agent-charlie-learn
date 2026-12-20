import { useLayoutEffect, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { choices, payload, mock, generate, addition } from '../services/mock'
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
    if (proposal) heading.current?.focus()
    else if (running || message) action.current?.focus()
  }, [running, message, proposal])

  function reset(status = '') {
    invalidate()
    setRunning(false)
    propose('')
    notify(status)
  }

  async function run() {
    if (request.current || !inputs.length) return
    const job = new AbortController()
    request.current = job
    setRunning(true)
    notify('')
    try {
      const response = await generate(mock, inputs, job.signal)
      if (request.current === job) propose(addition(response))
    } catch (error) {
      if (request.current === job)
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
    <section className="mock" aria-label="Offline simulation">
      <div className="flex items-center gap-2">
        <Sparkles size={16} />
        <small>SIMULATED · OFFLINE</small>
        <button type="button" className="ml-auto" onClick={close}>
          Close
        </button>
      </div>
      <h2 tabIndex={-1} ref={heading}>
        {proposal ? 'Compare drafts' : 'Choose inputs'}
      </h2>
      {!proposal ? (
        <>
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
                  <span className="block muted font-normal">
                    {input.text.slice(0, 48)}
                    {input.text.length > 48 && '…'}
                  </span>
                )}
              </span>
            </label>
          ))}
          {inputs.length > 0 && (
            <>
              <h3>Exact mock input</h3>
              <pre className="payload" tabIndex={0}>{JSON.stringify(inputs, null, 2)}</pre>
            </>
          )}
          <p role="status">{running ? 'Simulating locally…' : message}</p>
          {running ? (
            <button
              key="stop"
              type="button"
              ref={action}
              onClick={(event) => {
                if (event.detail < 2) reset('Simulation cancelled.')
              }}
            >
              Cancel simulation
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
