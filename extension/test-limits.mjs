import assert from 'node:assert/strict'
import { validateSession, encodeRequest } from './src/services/limits.ts'
const note = { time: '1234:00:00', body: 'a'.repeat(20000) }
const url = 'https://example.invalid/'
const file = { name: 'x'.repeat(255), size: 64000, text: 'é'.repeat(32000) }
const sample = {
  lecture: 'L'.repeat(160),
  section: 'S',
  course: 'C',
  url: url + 'a'.repeat(2048 - url.length),
  notes: [note],
  draft: 'a'.repeat(1500000),
  files: [file],
}
validateSession(sample)
const short = { ...sample, draft: 'Notes', notes: [{ body: '', time: '' }], files: [] }
for (const time of ['', '01:02', '12:59:59']) {
  validateSession({ ...short, notes: [{ ...note, time }] })
}
for (const time of ['60:00', '00:60', '01:60:00', '01:0२', '२:01:02']) {
  assert.throws(() => validateSession({ ...short, notes: [{ ...note, time }] }), /timestamp/)
}
validateSession({
  ...short,
  notes: Array(500).fill(note),
  files: [{ name: 'sample.pdf', size: 1000000 }],
})
validateSession({ ...short, files: Array.from({ length: 6 }, (_, i) => ({ ...file, name: String(i) })) })
for (const patch of [
  { course: 'x'.repeat(161) },
  { url: sample.url + 'a' },
  { url: 'https://user:pass@example.invalid/' },
  { notes: Array(501).fill(note) },
  { notes: [{ ...note, time: '12345:00:00' }] },
  { notes: [{ ...note, body: note.body + 'x' }] },
  { draft: sample.draft + 'x' },
  { files: [{ ...file, size: 1000001 }] },
  { files: Array(7).fill(file) },
  { files: [{ ...file, name: file.name + 'x' }] },
  { files: [{ ...file, text: file.text + 'x' }] },
])
  assert.throws(() => validateSession({ ...short, ...patch }))
const exact = {
  data: 'é'.repeat((4500000 - Buffer.byteLength(JSON.stringify({ data: 'x' }))) / 2) + 'x',
}
assert.equal(Buffer.byteLength(encodeRequest(exact)), 4500000)
assert.throws(() => encodeRequest({ data: exact.data + 'x' }), /UTF-8/)
console.log('PASS library input and request boundaries')
