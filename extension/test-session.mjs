import assert from 'node:assert/strict'
import test from 'node:test'
import {
  freshSession,
  edit,
  isEmpty,
  rebuild,
  undo,
  snapshot,
  parseSession,
  restore,
  save,
  recoveryJSON,
} from './src/services/session.ts'

const a = {
  ...freshSession(),
  step: 3,
  draft: 'Manual A\n',
  lecture: 'A',
  url: 'https://example.invalid/a',
  base: { id: 1, version: 1, url: 'https://example.invalid/a' },
  dirty: false,
}

test('fresh defaults never share objects after edits or resets', () => {
  const first = freshSession()
  const second = freshSession()
  assert.ok(isEmpty(first))
  first.notes[0].body = 'mutated'
  first.files.push({ name: 'example.pdf', size: 5 })
  assert.ok(!isEmpty(first))
  assert.ok(isEmpty(second))
  assert.deepEqual(freshSession(), second)
  assert.equal(second.outdated, false)
  assert.ok(!second.base)
})

test('editing does not advance base, navigation alone does not dirty drafts', () => {
  const moved = edit(a, { step: 2 })
  assert.equal(moved.dirty, false)
  const updated = edit(moved, { url: 'https://example.invalid/b' })
  assert.deepEqual(updated.base, a.base)
  assert.ok(updated.outdated && updated.dirty)
  assert.equal(a.outdated, false)
  assert.ok(!('base' in snapshot(updated)))
})

test('backup survives round trip, swaps exact drafts and becomes stale only after input changes', () => {
  const b = rebuild(a)
  const copy = parseSession(JSON.parse(JSON.stringify(b)))
  assert.equal(undo(copy).draft, a.draft)
  assert.equal(undo(copy).outdated, false)
  assert.equal(undo(undo(copy)).draft, b.draft)
  const changed = edit(copy, { notes: [{ time: '', body: 'new' }] })
  assert.equal(undo(changed).outdated, true)
  assert.equal(copy.previous.outdated, false)
  assert.ok(!('previous' in snapshot(copy)))
  assert.ok(!parseSession(snapshot(copy)).previous)
  assert.ok(!freshSession().previous)
})

test('invalid state is rejected before use and legacy drafts are preserved', () => {
  for (const patch of [
    { base: null },
    { dirty: 'yes' },
    { outdated: 1 },
    { previous: {} },
    { files: [{}] },
    { notes: [] },
    { step: 4 },
  ])
    assert.throws(() => parseSession({ ...a, ...patch }))
  const old = { ...snapshot(a) }
  delete old.outdated
  assert.equal(parseSession(old).draft, a.draft)
  assert.equal(parseSession(old).outdated, true)
})

test('only the active session storage key is touched', () => {
  const data = new Map([['unrelated', 'value']])
  globalThis.localStorage = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
    removeItem: (k) => data.delete(k),
  }
  save(a)
  assert.deepEqual(restore(), a)
  save(freshSession())
  assert.deepEqual([...data], [['unrelated', 'value']])
  assert.ok(isEmpty(restore()))
})

test('recovery uses the session schema without unrelated fields', () => {
  const sample = {
    ...a,
    extra: 'synthetic-canary',
    files: [{ name: 'example.pdf', size: 11, extra: 'synthetic-canary' }],
  }
  const contents = recoveryJSON(sample)
  assert.ok(!contents.includes('synthetic-canary'))
  assert.deepEqual(JSON.parse(contents).files, [{ name: 'example.pdf', size: 11 }])
})
