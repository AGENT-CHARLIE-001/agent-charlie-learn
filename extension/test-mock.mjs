import assert from 'node:assert/strict'
import test from 'node:test'
import { choices, payload, mock, generate, addition } from './src/services/mock.ts'

const session = {
  url: 'https://example.invalid/private',
  draft: 'manual',
  previous: { draft: 'previous' },
  notes: ['EXPOSE 8000', 'omit', 'https://internal/path', 'password = example', '  '].map(
    (body) => ({ time: '01:00', body }),
  ),
  files: [
    { name: 'Dockerfile', text: 'FROM python\nEXPOSE 8000' },
    { name: 'ports.svg', image: 'data:image/svg+xml,example' },
    { name: 'lesson.pdf', text: 'hidden' },
    { name: 'private.txt', text: 'Authorization: Bearer sample' },
  ],
}
const options = choices(session)
const selected = payload(options, new Set([0, 5, 6, 7, 8, 99]))
test('only explicitly selected safe note bodies and code reach the provider', () => {
  assert.deepEqual(payload(options, new Set()), [])
  assert.deepEqual(payload(options, new Set([2, 3, 4, 6, 7, 8])), [])
  assert.deepEqual(selected, [
    { kind: 'note', text: 'EXPOSE 8000' },
    { kind: 'code', text: 'FROM python\nEXPOSE 8000' },
  ])
})
test('exclude link and credential markers without excluding ordinary source code', () => {
  const notes = ['API_KEY=sample', '10.0.0.1/admin', 'internal.invalid/private', 'x'.repeat(20000)]
    .map(body => ({ body, time: '' }))
  const safe = payload(choices({ notes, files: [] }), new Set([0, 1, 2, 3]))
  assert.deepEqual(safe, [{ kind: 'note', text: notes[3].body }])
})
test('deterministic simulation, grounded explanation and research label', async () => {
  const run = () => generate(mock, selected, new AbortController().signal)
  const first = await run()
  assert.deepEqual(first, await run())
  assert.match(first.explanation, /8000/)
  assert.match(addition(first), /Simulated/)
  assert.match(addition(first), /Research.*Pending/)
})
test('reject empty inputs, invalid structure, unexpected fields and oversized output', async () => {
  const valid = { summary: 'a', explanation: 'b', practice: 'c' }
  const signal = new AbortController().signal
  await assert.rejects(generate(mock, [], signal))
  for (const value of [
    null,
    [],
    {},
    { ...valid, summary: ' ' },
    { ...valid, practice: 42 },
    { ...valid, link: 'extra' },
    { ...valid, explanation: 'x'.repeat(4097) },
  ])
    await assert.rejects(generate(async () => value, selected, signal))
})
test('timeout and cancel settle even when the provider ignores abort', async () => {
  const slow = () => new Promise(() => {})
  const request = new AbortController()
  await assert.rejects(generate(slow, selected, request.signal, 5), { name: 'TimeoutError' })
  const pending = generate(slow, selected, request.signal)
  request.abort()
  await assert.rejects(pending, { name: 'AbortError' })
})
