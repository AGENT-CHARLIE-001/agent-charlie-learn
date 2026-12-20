import { parseSession, snapshot, type Session } from './session'
import { encodeRequest, validateSession } from './limits'

type Base = NonNullable<Session['base']>
export type Entry = Pick<Session, 'course' | 'section' | 'lecture'> & Base & { updated: string }

export class Offline extends Error {}
export class UnknownWrite extends Error {}

export function loopback(action: string, body: string, signal: AbortSignal) {
  return fetch('http://127.0.0.1:8765/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Charlie': 'library-v1' },
    body,
    signal,
    credentials: 'omit',
    redirect: 'error',
  })
}

async function request<T>(action: string, data: object): Promise<T> {
  const body = encodeRequest(data)
  const writing = action === 'save' || action === 'delete'
  let response
  try {
    response = await loopback(action, body, AbortSignal.timeout(5000))
    if (response.ok) return await response.json()
  } catch {
    if (writing) throw new UnknownWrite()
    throw new Offline('Cannot reach the local library. Start the server and refresh.')
  }
  if (response.status === 403) throw new Offline('Restart the backend with this extension ID.')
  if (response.status === 422) {
    const issue = await response.json().catch(() => null)
    const hints = new Map([
      ['notes', 'Check timestamps and shorten notes to 20,000 characters each.'],
      ['files', 'Reduce attachment sizes or reattach the original files.'],
      ['draft', 'Use a nonempty draft of up to 1,500,000 characters.'],
      ['url', 'Use a full web URL without credentials, up to 2,048 characters.'],
      ['replace', 'Refresh the library before choosing the record again.'],
    ])
    throw Error(hints.get(issue?.field) ?? 'Check the lecture details and rebuild before saving.')
  }
  const messages: Record<number, string> = {
    404: 'The lecture was deleted. Refresh before choosing another.',
    409: 'Library changed. Refresh and review the latest version before saving.',
    413: 'Reduce the files or draft to fit the 4,500,000-byte limit.',
    503: 'Database unavailable. Check disk space and retry.',
  }
  if (writing && response.status >= 500 && response.status !== 503) throw new UnknownWrite()
  throw Error(messages[response.status] ?? 'Library request failed. Refresh to retry.')
}

const revision = ({ id, version }: Base) => ({ id, version })
export const list = () => request<Entry[]>('list', {})
export async function open(entry: Entry): Promise<Session> {
  const { id, version, session } = await request<{ id: number; version: number; session: Session }>(
    'open',
    { id: entry.id },
  )
  const copy = parseSession(session)
  if (
    id !== entry.id ||
    !Number.isSafeInteger(version) ||
    version < 1 ||
    copy.url !== entry.url ||
    copy.step !== 3 ||
    !copy.draft.trim() ||
    copy.outdated !== false
  )
    throw Error('Unexpected library copy. Refresh before reopening.')
  return { ...snapshot(copy), base: { id, version, url: copy.url }, dirty: false }
}

export function save(session: Session, previous?: Base) {
  validateSession(session)
  return request<Entry>('save', {
    session: snapshot(session),
    replace: previous && revision(previous),
  })
}

export const remove = (entry: Entry) => request('delete', revision(entry))

// A lost response can only be treated as success if both the expected revision
// and the saved content match, including attachments (regardless of key order).
export async function matches(session: Session, entry: Entry) {
  const actual = await open(entry)
  if (actual.base?.version !== entry.version) return false
  const canonical = (s: Session) =>
    JSON.stringify(snapshot(s), (_, v) =>
      v && typeof v === 'object' && !Array.isArray(v)
        ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
        : v,
    )
  return canonical(actual) === canonical(session)
}
