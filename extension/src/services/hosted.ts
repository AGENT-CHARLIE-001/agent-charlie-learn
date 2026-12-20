import type { Input, Provider } from './generation'
import { loopback } from './library'

export const model = 'openai/gpt-oss-20b'
export const destination = 'api.groq.com'

export function selectionError(inputs: Input[]) {
  if (inputs.length > 12 || new TextEncoder().encode(JSON.stringify(inputs)).length > 8192)
    return 'Select up to 12 items totaling 8,192 UTF-8 bytes including JSON.'
  if (inputs.some(({ text }) => /[\uD800-\uDFFF]/u.test(text)))
    return 'Correct invalid Unicode in your selection.'
  return ''
}

export class Quota extends Error {
  retryAt: number
  constructor(seconds: number) {
    super('Quota reached')
    this.retryAt = Date.now() + seconds * 1000
  }
}

export class ProviderError extends Error {}

export const hosted: Provider = async (selection, signal) => {
  const inputs = selection.map(({ kind, text }) => ({ kind, text }))
  if (!inputs.length || selectionError(inputs)) throw new ProviderError('Review your selection.')
  const id = crypto.randomUUID()
  const body = JSON.stringify({ id, model, confirmed: true, inputs })
  function cancel() {
    void loopback('cancel', JSON.stringify({ id }), AbortSignal.timeout(2000)).catch(() => {})
  }
  signal.addEventListener('abort', cancel, { once: true })
  const response = await loopback('generate', body, signal).finally(() =>
    signal.removeEventListener('abort', cancel),
  )
  if (response.status === 429) {
    const delay = response.headers.get('retry-after') ?? ''
    throw new Quota(/^\d{1,9}$/.test(delay) ? Math.max(1, Number(delay)) : 60)
  }
  if (!response.ok) {
    const messages: Record<number, string> = {
      403: 'Request not authorized. Keep using local simulation.',
      409: 'Duplicate request or another job in progress. Check before retrying.',
      413: 'Choose less text and review again.',
      422: 'Check for private text and review your selection.',
      503: 'Groq is disabled or unconfigured. Local simulation remains available.',
      504: 'Request timed out. Completion is unknown. Nothing will retry automatically.',
    }
    throw new ProviderError(
      messages[response.status] ?? 'No verified response. Check before retrying.',
    )
  }
  return response.json()
}
