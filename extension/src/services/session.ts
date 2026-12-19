export type Attachment = { name: string; size: number; text?: string; image?: string }
export type Note = { time: string; body: string }
export function freshSession() {
  return {
    course: '',
    section: '',
    lecture: '',
    url: '',
    step: 0,
    notes: [{ time: '', body: '' }],
    files: [] as Attachment[],
    draft: '',
    outdated: false,
  }
}
export type Session = ReturnType<typeof freshSession> & {
  base?: { id: number; version: number; url: string }
  dirty?: boolean
  previous?: { draft: string; outdated: boolean }
}
export const key = 'charlie.manual.v1'

export function isEmpty(s: Session) {
  return !(
    s.course ||
    s.section ||
    s.lecture ||
    s.url ||
    s.step ||
    s.draft ||
    s.previous ||
    s.base ||
    s.files.length ||
    s.notes.length !== 1 ||
    s.notes[0].body ||
    s.notes[0].time
  )
}

// SQLite receives lecture data only. Browser revision history stays on this device.
export function snapshot({
  course,
  section,
  lecture,
  url,
  step,
  notes,
  files,
  draft,
  outdated,
}: Session) {
  return {
    course,
    section,
    lecture,
    url,
    step,
    draft,
    outdated,
    notes: notes.map(({ time, body }) => ({ time, body })),
    files: files.map(({ name, size, image, text }) => ({ name, size, image, text })),
  }
}

// Export only session fields, never other storage keys or transport configuration.
export function recoveryJSON(s: Session) {
  const { base, previous, dirty } = s
  return JSON.stringify({
    ...snapshot(s),
    dirty,
    previous: previous && { draft: previous.draft, outdated: previous.outdated },
    base: base && { id: base.id, version: base.version, url: base.url },
  })
}

export function edit(s: Session, patch: Partial<ReturnType<typeof freshSession>>): Session {
  const inputs = ['course', 'section', 'lecture', 'url', 'notes', 'files'].some((k) => k in patch)
  const next = { ...s, ...patch }
  if (inputs || 'draft' in patch) next.dirty = true
  if (inputs && s.draft) next.outdated = true
  if (inputs && s.previous) next.previous = { ...s.previous, outdated: true }
  return next
}

export function rebuild(s: Session): Session {
  const previous = s.draft ? { draft: s.draft, outdated: s.outdated } : s.previous
  return { ...s, previous, step: 3, draft: markdown(s), outdated: false, dirty: true }
}

export function undo(s: Session): Session {
  if (!s.previous) return s
  return {
    ...s,
    draft: s.previous.draft,
    outdated: s.previous.outdated,
    previous: { draft: s.draft, outdated: s.outdated },
    dirty: true,
  }
}

export function restore(): Session {
  const saved = localStorage.getItem(key)
  if (saved === null) return freshSession()
  return parseSession(JSON.parse(saved))
}

export function parseSession(value: Session): Session {
  if (
    !value ||
    (value.outdated !== undefined && typeof value.outdated !== 'boolean') ||
    (value.dirty !== undefined && typeof value.dirty !== 'boolean') ||
    (value.base !== undefined &&
      (!value.base ||
        typeof value.base.url !== 'string' ||
        !Number.isSafeInteger(value.base.id) ||
        value.base.id < 1 ||
        !Number.isSafeInteger(value.base.version) ||
        value.base.version < 1)) ||
    (value.previous !== undefined &&
      (!value.previous ||
        typeof value.previous.draft !== 'string' ||
        typeof value.previous.outdated !== 'boolean')) ||
    ![value.course, value.lecture, value.section, value.url, value.draft].every(
      (field) => typeof field === 'string',
    ) ||
    !Number.isInteger(value.step) ||
    value.step < 0 ||
    value.step > 3 ||
    !Array.isArray(value.notes) ||
    !value.notes.length ||
    !value.notes.every((n) => n && typeof n.time === 'string' && typeof n.body === 'string') ||
    !Array.isArray(value.files) ||
    !value.files.every(
      (f) =>
        f &&
        typeof f.name === 'string' &&
        f.size >= 0 &&
        Number.isSafeInteger(f.size) &&
        (f.text === undefined || typeof f.text === 'string') &&
        (f.image === undefined || (typeof f.image === 'string' && f.image.startsWith('data:image/'))),
    )
  )
    throw Error('Invalid session')
  // Older sessions lack a snapshot. Preserve edits and flag uncertain drafts for review.
  return {
    ...value,
    outdated: value.outdated ?? Boolean(value.draft && value.draft !== markdown(value)),
  }
}

export function save(session: Session) {
  if (isEmpty(session)) localStorage.removeItem(key)
  else localStorage.setItem(key, JSON.stringify(session))
}

export async function selectFiles(existing: Attachment[], files: File[]) {
  const combined = [...existing, ...files]
  if (combined.length > 6 || combined.reduce((sum, f) => sum + f.size, 0) > 1_000_000)
    throw Error('Select up to 6 files totaling 1 MB or less.')
  if (new Set(combined.map((f) => f.name)).size !== combined.length)
    throw Error('Duplicate filename. Remove the original first.')
  const result = [...existing]
  for (const file of files) {
    if (!file.name || Array.from(file.name).length > 255)
      throw Error('Use file names of 1–255 characters.')
    const item: Attachment = { name: file.name, size: file.size }
    if (/\.(png|jpe?g|webp|svg)$/i.test(file.name)) {
      item.image = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(Error('Image could not be read.'))
        reader.readAsDataURL(file)
      })
    } else if (!/\.pdf$/i.test(file.name)) {
      if (
        !/^(Dockerfile|.+\.(txt|md|py|js|ts|tsx|jsx|css|html|sql|java|go|rs|cpp|c|sh|json|ya?ml))$/i.test(
          file.name,
        )
      )
        throw Error('Choose text, source code, a PDF or an image.')
      if (file.size > 64_000) throw Error('Choose a text file up to 64 KB.')
      item.text = await file.text()
      if (item.text.includes('\0') || new TextEncoder().encode(item.text).length > 64_000)
        throw Error('Choose UTF-8 text files up to 64 KB.')
    }
    result.push(item)
  }
  return result
}

export function markdown(s: Session) {
  const parts = [
    '# ' + s.lecture,
    s.course + ' / ' + s.section,
    s.url,
    '## Lecture notes',
    ...s.notes
      .filter((n) => n.body.trim())
      .map((n) => (n.time ? '**' + n.time + '** · ' : '') + n.body.trim()),
  ]
  for (const file of s.files) {
    parts.push('### ' + file.name)
    if (file.text === undefined) parts.push('Local reference only. Keep the original file.')
    else {
      const fence = '~'.repeat(Math.max(3, ...(file.text.match(/~+/g) ?? []).map((x) => x.length + 1)))
      parts.push([fence, file.text, fence].join('\n'))
    }
  }
  return [
    ...parts,
    '## Summary',
    '## AI explanation\n\nPending',
    '## Research and sources\n\nResearch pending',
    '## Revision\n\nWhat would I try on my own?',
  ].join('\n\n')
}

export function download(text: string, recovery = false) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([text], { type: recovery ? 'application/json' : 'text/markdown' }),
  )
  link.download = recovery ? 'charlie-recovery.json' : 'charlie-lecture.md'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
