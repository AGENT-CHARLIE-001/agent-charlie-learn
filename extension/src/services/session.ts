export type Attachment = { name: string; size: number; text?: string; image?: string }
export type Note = { time: string; body: string }
export const blank = {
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
export type Session = typeof blank
export const key = 'charlie.manual.v1'

export function restore(): Session {
  const saved = localStorage.getItem(key)
  if (!saved) return blank
  return parseSession(JSON.parse(saved))
}

export function parseSession(value: Session): Session {
  if (
    !value ||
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
        Number.isSafeInteger(f.size) &&
        (f.text === undefined || typeof f.text === 'string') &&
        (f.image === undefined || (typeof f.image === 'string' && f.image.startsWith('data:image/'))),
    )
  )
    throw Error('Invalid session')
  // Older sessions lack a snapshot. Preserve edits and flag uncertain drafts for review.
  value.outdated ??= Boolean(value.draft && value.draft !== markdown(value))
  return value
}

export function save(session: Session) {
  if (session === blank) localStorage.removeItem(key)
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
      if (file.size > 64_000) throw Error('Choose a text file under 64 KB.')
      item.text = await file.text()
      if (item.text.includes('\0')) throw Error('Choose UTF-8 text files.')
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

export function download(text: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }))
  link.download = 'charlie-lecture.md'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
