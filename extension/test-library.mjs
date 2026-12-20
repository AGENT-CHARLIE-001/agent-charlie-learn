import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readFile, rm, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const base = import.meta.dirname
const dist = join(base, 'dist')
const backend = join(base, '../backend')
const python = join(
  backend,
  '.venv',
  process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python',
)
const fixture = join(base, '../tests/fixtures/docker')
const lesson = JSON.parse(await readFile(join(fixture, 'lesson.json'), 'utf8'))
const dir = await mkdtemp(join(tmpdir(), 'charlie-test-'))
const db = join(dir, 'fixture.sqlite')
let server

async function start(id, fake = false) {
  server = spawn(
    python,
    fake ? ['-m', 'tests.provider_server', id] : ['-m', 'backend.app.main', '--extension-id', id],
    {
      cwd: join(base, '..'),
      env: { ...process.env, CHARLIE_DB: db },
      windowsHide: true,
    },
  )
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Backend startup timed out')), 15000)
    server.once('error', reject)
    server.once('exit', () => {
      clearTimeout(timer)
      reject(Error('Test backend exited. Keep port 8765 free.'))
    })
    server.stderr.on('data', (chunk) => {
      if (chunk.toString().includes('Uvicorn running on')) {
        clearTimeout(timer)
        resolve()
      } else process.stderr.write(chunk)
    })
  })
}
async function stop() {
  if (server?.pid && server.exitCode === null && server.signalCode === null) {
    const done = once(server, 'exit')
    server.kill()
    await done
  }
}
const context = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  headless: true,
  viewport: { width: 360, height: 676 },
  args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
})
try {
  context.setDefaultTimeout(6000)
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
  const id = new URL(worker.url()).hostname
  await start(id)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) assert.equal(new URL(r.url()).origin, 'http://127.0.0.1:8765')
  })
  page.on('response', (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url())
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const field = (name) => page.getByRole('textbox', { name, exact: true })
  const click = (name) => button(name).click()
  const accept = () => page.once('dialog', (d) => d.accept())
  const api = async (action, body = {}) => {
    const response = await context.request.post('http://127.0.0.1:8765/' + action, {
      data: body,
      headers: { origin: 'chrome-extension://' + id, 'X-Charlie': 'library-v1' },
    })
    assert.equal(response.status(), 200)
    return response.json()
  }
  // Lose only the caller's response. SQLite must have committed before the simulated timeout.
  const loseResponse = async (action, intervene = false) =>
    page.evaluate(
      ({ action, intervene }) => {
        const original = window.fetch
        window.fetch = async (url, init) => {
          const result = await original(url, init)
          if (String(url).endsWith('/' + action) && result.ok) {
            window.fetch = original
            if (intervene) {
              const { id, version } = await result.json()
              const { session } = JSON.parse(init.body)
              session.draft = 'Intervening edit'
              await original(url, {
                ...init,
                body: JSON.stringify({ session, replace: { id, version } }),
              })
            }
            throw new TypeError('Lost response')
          }
          return result
        }
      },
      { action, intervene },
    )
  await page.goto(new URL('index.html', worker.url()).href)
  for (const name of ['Course', 'Section', 'Lecture'])
    await field(name).fill(lesson[name.toLowerCase()])
  await field('Lecture URL').fill(lesson.url)
  await click('Start session')
  await field('Timestamp').fill('01:08')
  await field('Personal notes').fill('Host port 8080')
  await page
    .locator('input[type=file]')
    .setInputFiles(['server.py', 'ports.svg'].map((name) => join(fixture, name)))
  await page.getByText('server.py', { exact: true }).waitFor()
  await click('Preview inputs')
  await click('Create draft')
  const draft = field('Draft')
  const edited = (await draft.inputValue()) + '\nMy answer: 9090'
  await draft.fill(edited)
  await click('Library')
  await click('Save to library')
  await page.getByText('Saved to SQLite', { exact: true }).waitFor()
  assert.equal(await button('Open lecture').count(), 1)
  await mkdir(join(base, 'test-output'), { recursive: true })
  await page.screenshot({ path: join(base, 'test-output/library.png') })
  await click('Close library')
  await stop()
  await click('Library')
  await page.getByText(/Cannot reach the local library/).waitFor()
  await click('Close library')
  await page.reload()
  assert.equal(await draft.inputValue(), edited)
  const key = 'charlie.manual.v1'
  accept()
  await click('Clear session')
  await field('Course').waitFor()
  await field('Course').fill('Other course')
  const reset = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
  console.log('T02 fresh session outdated:', reset.outdated)
  for (const name of ['Section', 'Lecture']) await field(name).fill('A')
  await field('Lecture URL').fill('https://example.invalid/a')
  await click('Start session')
  await field('Personal notes').fill('Only in A')
  await click('Preview inputs')
  await click('Create draft')
  const a = await draft.inputValue()
  await start(id)
  await click('Library')
  page.once('dialog', (d) => d.dismiss())
  await click('Open lecture')
  await click('Close library')
  assert.equal(await draft.inputValue(), a)
  await click('Library')
  accept()
  await click('Open lecture')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.equal(await draft.inputValue(), edited)
  await page.reload()
  assert.equal(await draft.inputValue(), edited)
  const restored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
  console.log('T01 restored session outdated:', restored.outdated)
  assert.deepEqual([reset.outdated, restored.outdated], [false, false])
  assert.ok(!reset.base && !reset.draft && !reset.files.length && !reset.notes[0].body)
  await click('Library')
  accept()
  await click('Save to library')
  await page.getByText('Saved to SQLite', { exact: true }).waitFor()
  const [first] = await api('list')
  assert.equal(first.version, 1)
  assert.equal((await api('list')).length, 1)
  await click('Close library')
  await click('Simulate explanation')
  await page.getByRole('checkbox').first().check()
  await click('Run simulation')
  await click('Accept addition')
  await page.getByText('Not saved to SQLite', { exact: true }).waitFor()
  const accepted = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
  assert.deepEqual(accepted.base, restored.base)
  assert.equal(accepted.previous.draft, edited)
  assert.equal((await api('open', { id: first.id })).session.draft, edited)
  assert.equal((await api('list'))[0].version, 1)
  // Corrupt only the temporary profile. Reset must leave the database accessible.
  await page.evaluate((k) => localStorage.setItem(k, '{broken-json'), key)
  await page.reload()
  accept()
  await click('Reset session')
  await field('Course').waitFor()
  await click('Library')
  await click('Open lecture')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.equal(await draft.inputValue(), edited)
  await click('Back')
  await page.getByRole('img', { name: 'ports.svg' }).evaluate((img) => img.decode())
  await click('Resume draft')
  await draft.fill(edited + '!')
  await click('Library')
  page.once('dialog', (d) => d.dismiss())
  await click('Save to library')
  await page.getByText(/UTC · v1/).waitFor()
  const b = await api('open', { id: first.id })
  const external = await api('save', {
    session: { ...b.session, draft: 'External v2' },
    replace: { id: first.id, version: 1 },
  })
  assert.equal(external.version, 2)
  await click('Refresh library')
  await page.getByText(/Library conflict/).waitFor()
  await click('Compare copies')
  await page.getByText(/Copies differ/).waitFor()
  const backup = page.waitForEvent('download')
  await click('Download browser copy')
  const recovered = JSON.parse(await readFile(await (await backup).path(), 'utf8'))
  assert.equal(recovered.draft, edited + '!')
  assert.equal(recovered.base.version, 1)
  assert.equal(await page.getByText(/PowerShell/).count(), 0)
  await page.screenshot({ path: join(base, 'test-output/conflict.png') })
  await click('Close library')
  await page.reload()
  assert.equal(await draft.inputValue(), edited + '!')
  assert.equal(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).base.version, key), 1)
  await click('Library')
  await page.getByText(/Library conflict/).waitFor()
  assert.equal((await api('open', { id: first.id })).session.draft, 'External v2')
  accept()
  await click('Open lecture')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.equal(await draft.inputValue(), 'External v2')
  await draft.fill('Replacement v3')
  await click('Library')
  await loseResponse('save')
  accept()
  await click('Save to library')
  await page.getByText('Save verified after a lost response.').waitFor()
  await page.screenshot({ path: join(base, 'test-output/reconciled.png') })
  assert.equal((await api('list'))[0].version, 3)
  assert.equal(await button('Open lecture').count(), 1)
  await click('Close library')
  await draft.fill('Local v4')
  await click('Library')
  await loseResponse('save', true)
  accept()
  await click('Save to library')
  await page.getByText(/Save unconfirmed/).waitFor()
  await page.getByText(/Library conflict/).waitFor()
  assert.equal((await api('open', { id: first.id })).session.draft, 'Intervening edit')
  assert.equal(await draft.inputValue(), 'Local v4')
  await loseResponse('delete')
  accept()
  await click('Delete ' + lesson.lecture)
  await page.getByText('Deletion verified after a lost response.').waitFor()
  assert.equal(await button('Open lecture').count(), 0)
  await page.getByText(/The library copy was deleted/).waitFor()
  await loseResponse('save')
  accept()
  await click('Save as new lecture')
  await page.getByText('Save verified after a lost response.').waitFor()
  assert.equal((await api('list')).length, 1)
  assert.equal((await api('list'))[0].version, 1)
  await click('Close library')
  const variant = lesson.url + '?chapter=2#one'
  await api('save', { session: { ...b.session, url: variant } })
  for (let index = 0; index < 3; index++) await click('Back')
  await field('Lecture URL').fill(variant)
  await click('Start session')
  await click('Preview inputs')
  accept()
  await click('Create draft')
  await click('Library')
  await page.getByText(/This URL is already saved/).waitFor()
  assert.equal(await button('Open lecture').count(), 2)
  assert.equal(await button('Save to library').count(), 0)
  await click('Close library')
  accept()
  await click('Clear session')
  const large = { ...b.session, url: lesson.url + '#large', draft: 'x'.repeat(1450000) }
  await page.evaluate(({ key, large }) => localStorage.setItem(key, JSON.stringify(large)), {
    key,
    large,
  })
  await page.reload()
  await click('Library')
  await button('Save to library').waitFor()
  const before = performance.now()
  await click('Save to library')
  await page.getByText('Saved to SQLite', { exact: true }).waitFor()
  console.log('1.45M-character draft save via UI (ms):', Math.round(performance.now() - before))
  // Seed an earlier-format record directly in the temporary database, bypassing new-write validation.
  await click('Close library')
  const legacy = { ...b.session, lecture: 'Legacy timestamp', url: lesson.url + '#legacy' }
  legacy.notes = [{ time: '01:0२', body: 'Correct the clock' }]
  execFileSync(
    python,
    [
      '-c',
      `
import json, sqlite3, sys
payload = sys.stdin.buffer.read().decode("utf8")
with sqlite3.connect(sys.argv[1]) as conn:
    conn.execute("INSERT INTO lectures(url,payload,version) VALUES(?,?,7)", (json.loads(payload)["url"], payload))
`,
      db,
    ],
    { input: JSON.stringify(legacy), windowsHide: true },
  )
  const legacyId = (await api('list')).find((entry) => entry.url === legacy.url).id
  await click('Library')
  accept()
  await page
    .locator('section')
    .filter({ hasText: legacy.lecture })
    .getByRole('button', { name: 'Open lecture' })
    .click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await click('Library')
  accept()
  await click('Save to library')
  await page.getByRole('alert').filter({ hasText: 'timestamps' }).waitFor()
  await page.screenshot({ path: join(base, 'test-output/legacy-timestamp.png') })
  assert.deepEqual(await api('open', { id: legacyId }), {
    id: legacyId,
    version: 7,
    session: legacy,
  })
  await click('Close library')
  await click('Back')
  await click('Back')
  assert.equal(await field('Timestamp').inputValue(), '01:0२')
  await field('Timestamp').fill('01:02')
  await click('Preview inputs')
  accept()
  await click('Create draft')
  await click('Library')
  accept()
  await click('Save to library')
  await page.getByText('Saved to SQLite', { exact: true }).waitFor()
  const corrected = await api('open', { id: legacyId })
  assert.equal(corrected.version, 8)
  assert.equal(corrected.session.notes[0].time, '01:02')
  await click('Close library')
  // Hold the mock callback until after A -> B -> A, even if its timer is cleared.
  const alternate = {
    ...corrected.session,
    url: lesson.url + '#alternate',
    lecture: 'Other lesson',
  }
  await api('save', { session: alternate })
  await page.evaluate(() => {
    const schedule = window.setTimeout
    window.setTimeout = (fn, delay, ...args) => {
      if (delay !== 900) return schedule(fn, delay, ...args)
      window.releaseMock = fn
      window.setTimeout = schedule
      return 0
    }
  })
  await click('Simulate explanation')
  await page.getByRole('checkbox').first().check()
  await click('Run simulation')
  await button('Cancel simulation').waitFor()
  for (const target of [alternate, corrected.session]) {
    await click('Library')
    accept()
    await page
      .locator('dialog section')
      .filter({ hasText: target.lecture })
      .getByRole('button', { name: 'Open lecture' })
      .click()
    await page.getByRole('dialog').waitFor({ state: 'hidden' })
    assert.equal(
      await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).url, key),
      target.url,
    )
  }
  await page.evaluate(() => window.releaseMock())
  await button('Simulate explanation').waitFor()
  assert.equal(await button('Accept addition').count(), 0)
  assert.equal(
    await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).draft, key),
    corrected.session.draft,
  )
  assert.equal(await draft.inputValue(), corrected.session.draft.replace(/\r\n?/g, '\n'))
  // R40-01. Exercise the production provider and the real HTTP and SQLite boundary.
  const boundary = 'a'.repeat(99) + '🚀'
  const manual = '手動のメモ · हिन्दी · café · e\u0301  \n'
  accept()
  await click('Clear session')
  for (const name of ['Course', 'Section', 'Lecture']) await field(name).fill('Unicode regression')
  await field('Lecture URL').fill(lesson.url + '#unicode')
  await click('Start session')
  await field('Personal notes').fill(boundary)
  await click('Preview inputs')
  await click('Create draft')
  await draft.fill(manual)
  await click('Simulate explanation')
  await page.getByRole('checkbox').first().check()
  await click('Run simulation')
  await click('Accept addition')
  const expected = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).draft, key)
  await click('Library')
  const saving = page.waitForResponse((response) => response.url().endsWith('/save'))
  await click('Save to library')
  const response = await saving
  const body = await response.json()
  assert.equal(response.status(), 200, 'Unicode save failed for ' + body.field)
  await page.getByText('Saved to SQLite', { exact: true }).waitFor()
  assert.ok(expected.startsWith(manual + '\n\n## Simulated'))
  assert.ok(expected.includes(boundary))
  assert.equal(await draft.inputValue(), expected)
  const retrieved = await api('open', { id: body.id })
  assert.equal(retrieved.session.draft, expected)
  assert.equal(retrieved.session.notes[0].body, boundary)
  await click('Close library')
  await page.reload()
  accept()
  await click('Restore previous draft')
  assert.equal(await draft.inputValue(), manual)
  assert.equal((await api('open', { id: body.id })).session.draft, expected)
  console.log(
    'R40-01 save HTTP',
    response.status(),
    'version',
    retrieved.version,
    'exact UTF-8 bytes',
    Buffer.byteLength(expected),
    'manual draft restored',
  )
  // P03–P05. Default server refuses generation. Test server accepts one synthetic selection.
  await page.setViewportSize({ width: 280, height: 720 })
  await click('Back')
  await click('Back')
  await field('Personal notes').fill('Explain tokenization 🚀')
  await click('Preview inputs')
  accept()
  await click('Create draft')
  await draft.fill(manual)
  const requests = []
  page.on('request', (req) => {
    if (req.url().endsWith('/generate')) requests.push(req.postDataJSON())
  })
  const press = (name) => button(name).press('Enter')
  const confirmTest = async () => {
    await press('Review request')
    await press('Confirm local test')
  }
  async function choose() {
    await press('Simulate explanation')
    await press('Groq preview')
    await page.getByRole('checkbox').first().press('Space')
  }
  async function shot(name) {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.locator('.mock').screenshot({ path: join(base, 'test-output', name + '.png') })
  }
  await choose()
  await press('Review request')
  assert.ok(await page.locator('.mock h2').evaluate((el) => document.activeElement === el))
  await shot('provider-confirm')
  await page.getByRole('checkbox').first().press('Space')
  assert.equal(await button('Confirm local test').count(), 0)
  await page.getByRole('checkbox').first().press('Space')
  assert.equal(requests.length, 0)
  await confirmTest()
  await page.getByText(/Groq is disabled/).waitFor()
  await stop()
  await start(id, true)
  const beforeTest = await api('list')
  await confirmTest()
  await page.getByText(/Queued locally/).waitFor()
  await shot('provider-queue')
  assert.ok(await button('Review request').isDisabled())
  await page.waitForFunction(() => !document.querySelector('.mock .primary').disabled)
  assert.equal(requests.length, 2)
  for (const status of [500, 'invalid']) {
    const result = page.waitForResponse((r) => r.url().endsWith('/generate'))
    await confirmTest()
    assert.equal((await result).status(), 502, String(status))
    await page.getByText(/No verified response/).waitFor()
    assert.ok(!(await page.locator('body').innerText()).includes('synthetic-canary'))
  }
  await confirmTest()
  await button('Cancel request').waitFor()
  await page.waitForTimeout(300)
  const cancelling = page.waitForResponse((r) => r.url().endsWith('/cancel'))
  await press('Cancel request')
  const cancelled = await cancelling
  assert.deepEqual(cancelled.request().postDataJSON(), { id: requests.at(-1).id })
  assert.equal(cancelled.status(), 200)
  await page.getByText(/Cancelled locally/).waitFor()
  await confirmTest()
  await button('Accept addition').waitFor()
  await shot('provider-review')
  await page.evaluate(() => {
    const write = Storage.prototype.setItem
    Storage.prototype.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError')
    }
    window.restoreWrite = () => {
      Storage.prototype.setItem = write
    }
  })
  await press('Accept addition')
  await button('Retry save').waitFor()
  assert.equal(await draft.inputValue(), manual)
  await page.evaluate(() => window.restoreWrite())
  await press('Retry save')
  await choose()
  await confirmTest()
  await press('Accept addition')
  const proposed = await draft.inputValue()
  assert.ok(proposed.includes('Tokens 🚀') && proposed.includes('Research: Pending'))
  assert.deepEqual(await api('list'), beforeTest)
  assert.equal(requests.length, 7)
  assert.equal(new Set(requests.map((r) => r.id)).size, requests.length)
  for (const { id: requestId, ...payload } of requests) {
    assert.ok(requestId)
    assert.deepEqual(payload, {
      model: 'openai/gpt-oss-20b',
      confirmed: true,
      inputs: [{ kind: 'note', text: 'Explain tokenization 🚀' }],
    })
  }
  await click('Library')
  accept()
  await click('Save to library')
  await page.getByText('Saved to SQLite', { exact: true }).waitFor()
  assert.equal((await api('open', { id: body.id })).session.draft, proposed)
  await click('Close library')
  await page.reload()
  accept()
  await click('Restore previous draft')
  assert.equal(await draft.inputValue(), manual)
  console.log(
    'PASS disabled provider, consent, quota, retry, failure, cancellation, backup and undo',
  )
  assert.deepEqual(errors, [])
  console.log(
    'PASS Chrome / FastAPI / SQLite',
    context.browser().version(),
    new Date().toISOString(),
  )
} finally {
  await stop()
  await context.close()
  await rm(dir, { recursive: true, force: true })
}
