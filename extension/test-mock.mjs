import assert from 'node:assert/strict'
import test from 'node:test'
import { choices, payload, generate, addition, excerpt } from './src/services/generation.ts'
import { mock } from './src/services/mock.ts'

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
test('keep grapheme clusters whole at both preview and generation limits', () => {
  for (const limit of [48, 100]) {
    for (const cluster of ['🚀', '👩🏽‍💻', '🇮🇳', 'e\u0301']) {
      const exact = 'a'.repeat(limit - 1) + cluster
      assert.equal(excerpt(exact, limit, '…'), exact)
      assert.equal(excerpt(exact + 'next', limit, '…'), exact + '…')
    }
  }
})

test('keep an emoji at position 100 and multilingual text intact in generated Markdown', async () => {
  const boundary = 'a'.repeat(99) + '🚀'
  const multilingual = 'हिन्दी 中文 العربية café'
  const inputs = [boundary + 'omit', multilingual].map((text) => ({ kind: 'note', text }))
  const result = await generate(mock, inputs, new AbortController().signal)
  for (const value of Object.values(result)) {
    assert.ok(value.includes(boundary))
    assert.ok(!value.includes('omit'))
  }
  assert.ok(result.summary.includes(multilingual))
  assert.equal(Buffer.from(addition(result)).toString(), addition(result))
})

test('reject unpaired surrogates in every provider field', async () => {
  const valid = { summary: '🚀', explanation: '概要', practice: 'प्रश्न' }
  for (const field of Object.keys(valid)) {
    for (const malformed of ['\ud83d', 'a\udc00b', '\udc00\ud800']) {
      const provider = async () => ({ ...valid, [field]: malformed })
      await assert.rejects(
        generate(provider, selected, new AbortController().signal),
        /Invalid response/,
      )
    }
  }
})

test('only explicitly selected safe note bodies and code reach the provider', () => {
  assert.deepEqual(payload(options, new Set()), [])
  assert.deepEqual(payload(options, new Set([2, 3, 4, 6, 7, 8])), [])
  assert.deepEqual(selected, [
    { kind: 'note', text: 'EXPOSE 8000' },
    { kind: 'code', text: 'FROM python\nEXPOSE 8000' },
  ])
})
test('exclude link and credential markers without excluding ordinary source code', () => {
  const notes = [
    'API_KEY=sample',
    '10.0.0.1/admin',
    'internal.invalid/private',
    'x'.repeat(20000),
  ].map((body) => ({ body, time: '' }))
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

test('educational terms are distinct from sensitive markers', () => {
  const notes = ['Explain tokenization', 'A tokenizer', 'token=example', 'Bearer sample'].map(
    (body) => ({ body, time: '' }),
  )
  assert.deepEqual(
    choices({ notes, files: [] }).map((item) => Boolean(item.input)),
    [true, true, false, false],
  )
})

test('shared boundary blocks private inputs and strips metadata before dispatch', async () => {
  const seen = []
  const provider = async (inputs) => {
    seen.push(inputs)
    return { summary: 'A', explanation: 'B', practice: 'C' }
  }
  const signal = new AbortController().signal
  for (const text of ['https://private.invalid', 'gsk_syntheticexample', '\ud800', ' '])
    await assert.rejects(generate(provider, [{ kind: 'note', text }], signal))
  await generate(provider, [{ kind: 'code', text: 'print(1)', name: 'private.py' }], signal)
  assert.deepEqual(seen, [[{ kind: 'code', text: 'print(1)' }]])
})
