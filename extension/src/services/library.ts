import { parseSession, type Session } from './session'

export type Entry = Pick<Session, 'url' | 'course' | 'section' | 'lecture'> & {
  id: number
  version: number
  updated: string
}

async function request<T>(action: string, data: object): Promise<T> {
  const response = await fetch('http://127.0.0.1:8765/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Charlie': 'library-v1' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(5000),
    credentials: 'omit',
    redirect: 'error',
  })
  if (!response.ok) {
    const messages: Record<number, string> = {
      403: 'Extension ID mismatch. Restart the backend with the ID below.',
      404: 'That lecture was removed. Refresh the library.',
      409: 'Library changed. Refresh and review before trying again.',
      413: 'Session too large. Reduce attachments or export Markdown.',
      422: 'Check the lecture details, timestamps and file limits before saving.',
      503: 'Database unavailable. Check disk space and retry.',
    }
    throw Error(messages[response.status] ?? 'Library request failed. Refresh and retry.')
  }
  return response.json()
}

const revision = ({ id, version }: Entry) => ({ id, version })
export const list = () => request<Entry[]>('list', {})
export async function open(entry: Entry) {
  const session = parseSession(await request<Session>('open', { id: entry.id }))
  if (
    session.url !== entry.url ||
    session.step !== 3 ||
    !session.draft.trim() ||
    session.outdated !== false
  )
    throw Error('Unexpected library copy. Refresh before reopening.')
  return session
}
export const save = (session: Session, previous?: Entry) =>
  request<Entry>('save', { session, replace: previous && revision(previous) })
export const remove = (entry: Entry) => request('delete', revision(entry))
