import type { Session } from './session'

export const limits = {
  title: 160,
  url: 2048,
  notes: 500,
  body: 20000,
  time: 10,
  draft: 1500000,
  files: 6,
  size: 1000000,
  text: 64000,
  name: 255,
  image: 1400000,
  request: 4500000,
}

export const timestampPattern = /^(([0-9]+:)?[0-5]?[0-9]:[0-5][0-9])?$/
const bytes = (text: string) => new TextEncoder().encode(text).length
const exceeds = (text: string, limit: number) => text.length > limit && Array.from(text).length > limit

export function validateUrl(url: string) {
  const message =
    'Use a full http:// or https:// lecture URL without credentials, up to 2,048 characters.'
  if (!/^https?:\/\//.test(url) || exceeds(url, limits.url)) throw Error(message)
  let parsed
  try {
    parsed = new URL(url)
  } catch {
    throw Error(message)
  }
  if (parsed.username || parsed.password) throw Error(message)
}

export function validateSession(session: Session) {
  for (const field of ['course', 'section', 'lecture'] as const) {
    if (!session[field].trim() || exceeds(session[field], limits.title))
      throw Error('Enter a ' + field + ' of 1–160 characters.')
  }
  validateUrl(session.url)
  if (!session.draft.trim() || exceeds(session.draft, limits.draft))
    throw Error('Keep the draft between 1 and 1,500,000 characters.')
  if (!session.notes.length || session.notes.length > limits.notes)
    throw Error('Keep 1–500 notes per session.')
  for (const note of session.notes) {
    if (exceeds(note.body, limits.body)) throw Error('Shorten each note to 20,000 characters or fewer.')
    if (note.time.length > limits.time || !timestampPattern.test(note.time))
      throw Error(
        'Go back to Capture notes. Use digits 0–9 for timestamps (mm:ss or hh:mm:ss), or leave them blank.',
      )
  }
  if (session.files.length > limits.files || session.files.reduce((n, f) => n + f.size, 0) > limits.size)
    throw Error('Use up to 6 files totaling 1 MB or less.')
  for (const file of session.files) {
    if (
      !file.name ||
      exceeds(file.name, limits.name) ||
      !Number.isSafeInteger(file.size) ||
      file.size < 0
    )
      throw Error('Reattach the file with a name of 1–255 characters.')
    if (file.text !== undefined && bytes(file.text) > limits.text)
      throw Error('Use text files up to 64,000 UTF-8 bytes each.')
    if (
      file.image !== undefined &&
      (file.image.length > limits.image ||
        !/^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(file.image))
    )
      throw Error('Reattach the image as PNG, JPEG, WebP or SVG, up to 1 MB.')
  }
}

export function encodeRequest(data: object) {
  const body = JSON.stringify(data)
  if (bytes(body) > limits.request)
    throw Error('Request exceeds 4,500,000 UTF-8 bytes. Reduce the files or draft before saving.')
  return body
}
