import type { Session } from './session'

export type Input = { kind: 'note' | 'code'; text: string }
type Choice = { label: string; input?: Input; reason?: string }
type Result = { summary: string; explanation: string; practice: string }
export type Provider = (inputs: readonly Input[], signal: AbortSignal) => Promise<unknown>

// Reject the whole item so the preview never silently changes the selected text.
const link =
  /:\/\/|www\.|localhost\b|(?:^|\s)\/\/\S+|@[\w.-]+|\b(?:\d{1,3}\.){3}\d{1,3}[:/]|\.[a-z]{2,}\/\S/i
const credential =
  /password|passwd|authorization|bearer|credential|cookie|secret|token(?!ization\b|izer\b)|(?:api|private|access)[_ -]?key|(?:sk-|gsk_|AIza|gh[pousr]_|github_pat_|AKIA)[a-z0-9_-]{8,}/i

function choice(label: string, kind: Input['kind'], text: string): Choice {
  if (!text.trim()) return { label, reason: 'Empty' }
  if (link.test(text) || credential.test(text))
    return { label, reason: 'Possible link or credential' }
  return { label, input: { kind, text } }
}

export function choices({ notes, files }: Pick<Session, 'notes' | 'files'>): Choice[] {
  return [
    ...notes.map((note, i) => choice('Note ' + (i + 1), 'note', note.body)),
    ...files.map((file) =>
      file.image !== undefined ||
      /\.(png|jpe?g|webp|svg|pdf)$/i.test(file.name) ||
      file.text === undefined
        ? { label: file.name, reason: 'Images and PDFs unsupported' }
        : choice(file.name, 'code', file.text),
    ),
  ]
}

export function payload(options: Choice[], selected: Set<number>) {
  return options.flatMap(({ input }, i) => (input && selected.has(i) ? [input] : []))
}

const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' })

export function excerpt(text: string, limit: number, suffix = '') {
  if (text.length <= limit) return text
  let count = 0
  for (const { index } of graphemes.segment(text)) {
    if (count++ === limit) return text.slice(0, index) + suffix
  }
  return text
}

export async function generate(
  provider: Provider,
  inputs: Input[],
  signal: AbortSignal,
  timeout = 8000,
): Promise<Result> {
  if (
    !inputs.length ||
    inputs.some(
      ({ kind, text }) =>
        (kind !== 'note' && kind !== 'code') ||
        typeof text !== 'string' ||
        /[\uD800-\uDFFF]/u.test(text) ||
        !choice('', kind, text).input,
    )
  )
    throw Error('Review selected inputs.')
  const approved = inputs.map(({ kind, text }) => ({ kind, text }))
  const job = new AbortController()
  const cancel = () => job.abort(signal.reason)
  signal.throwIfAborted()
  signal.addEventListener('abort', cancel, { once: true })
  const timer = setTimeout(() => job.abort(new DOMException('Timed out', 'TimeoutError')), timeout)
  try {
    const result = await Promise.race([
      new Promise<never>((_, reject) =>
        job.signal.addEventListener('abort', () => reject(job.signal.reason), { once: true }),
      ),
      provider(approved, job.signal),
    ])
    const fields = ['summary', 'explanation', 'practice'] as const
    if (
      !result ||
      typeof result !== 'object' ||
      Array.isArray(result) ||
      Object.keys(result).length !== fields.length ||
      !fields.every((key) => {
        const value = (result as Record<string, unknown>)[key]
        return (
          Object.hasOwn(result, key) &&
          typeof value === 'string' &&
          value.length <= 1024 &&
          // Unicode mode treats a valid surrogate pair as one code point outside this range.
          !/[\uD800-\uDFFF]/u.test(value) &&
          value.trim()
        )
      })
    )
      throw Error('Invalid response')
    return result as Result
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
  }
}

export function addition({ summary, explanation, practice }: Result, hosted = false) {
  return (
    (hosted ? '\n\n## Groq transport test (simulated)\n\n' : '\n\n## Simulated study notes\n\n') +
    summary +
    '\n\n### Explanation\n\n' +
    explanation +
    '\n\n### Practice\n\n' +
    practice +
    '\n\nResearch: Pending'
  )
}
