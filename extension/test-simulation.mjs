import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { freshSession, key } from './src/services/session.ts'

const dist = join(import.meta.dirname, 'dist')
const fixtures = join(import.meta.dirname, '../tests/fixtures/docker')
const output = join(import.meta.dirname, 'test-output')
await mkdir(output, { recursive: true })
const { course, section, lecture, url, notes } = JSON.parse(
  await readFile(join(fixtures, 'lesson.json')),
)
const code = await readFile(join(fixtures, 'Dockerfile'), 'utf8')
const original = {
  ...freshSession(),
  course,
  section,
  lecture,
  url,
  step: 3,
  notes: [notes[1], notes[2], 'https://private.invalid/'].map((body) => ({ time: '', body })),
  files: [
    { name: 'Dockerfile', text: code, size: code.length },
    { name: 'slides.pdf', size: 1 },
  ],
  draft: 'My Docker revision\n\nCheck host port 8080.  \n',
  previous: { draft: 'Previous edit', outdated: true },
  base: { id: 1, url, version: 3 },
  dirty: false,
}
const context = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  headless: true,
  viewport: { width: 280, height: 720 },
  args: ['--disable-extensions-except=' + dist, '--load-extension=' + dist],
})
const errors = []
try {
  context.setDefaultTimeout(5000)
  await context.setOffline(true)
  context.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push('HTTP request')
  })
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(new URL('/index.html', worker.url()).href)
  const store = (data) =>
    page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [key, data])
  const read = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const press = (name) => button(name).press('Enter')
  const trigger = 'Simulate explanation'
  const box = (i) => page.getByRole('checkbox').nth(i)
  const accept = button('Accept addition')
  const draft = page.locator('.editor')
  const focused = (el) => el.evaluate((node) => node === document.activeElement)
  async function shot(name) {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.locator('.mock').screenshot({ path: join(output, name + '.png') })
  }
  async function start() {
    await press(trigger)
    await box(0).check()
    await press('Run simulation')
  }
  await store(original)
  await page.reload()
  await press(trigger)
  assert.ok(await button('Run simulation').isDisabled())
  assert.ok((await box(2).isDisabled()) && (await box(4).isDisabled()))
  await box(0).press('Space')
  await box(3).check()
  assert.deepEqual(JSON.parse(await page.locator('.mock pre').innerText()), [
    { kind: 'note', text: notes[1] },
    { kind: 'code', text: code },
  ])
  await shot('mock-input')
  await page.evaluate(() => {
    const schedule = window.setTimeout
    window.starts = 0
    window.setTimeout = (fn, delay, ...args) => {
      if (delay === 900) window.starts++
      return schedule(fn, window.timeoutTest && delay === 8000 ? 75 : delay, ...args)
    }
  })
  await button('Run simulation').evaluate((el) => {
    el.click()
    el.click()
  })
  await press('Cancel simulation')
  assert.equal(await page.evaluate(() => window.starts), 1)
  await page.evaluate(() => (window.timeoutTest = true))
  await press('Retry simulation')
  await page.getByText('Simulation timed out.').waitFor()
  await page.evaluate(() => (window.timeoutTest = false))
  await press('Retry simulation')
  await accept.waitFor()
  assert.equal(await page.locator('.mock pre').first().textContent(), original.draft)
  await shot('mock-compare')
  await press('Discard suggestion')
  await page.waitForFunction(() =>
    document.activeElement.textContent.includes('Simulate explanation'),
  )
  assert.ok(await focused(button(trigger)))
  assert.deepEqual(await read(), original)

  await start()
  await box(1).check()
  assert.ok(await button('Run simulation').isEnabled())
  await press('Run simulation')
  await draft.fill('Modified')
  await draft.fill(original.draft)
  await button(trigger).waitFor()
  assert.equal(await accept.count(), 0)
  await start()
  await accept.waitFor()
  await draft.fill('New revision')
  assert.equal(await accept.count(), 0)
  await start()
  await page.reload()
  await button(trigger).waitFor()
  assert.equal(await page.locator('.mock').count(), 0)
  await start()
  page.once('dialog', (d) => d.accept())
  await press('Clear session')
  await page.getByText('New session', { exact: true }).waitFor()
  assert.equal(await read(), null)
  await store(original)
  await page.reload()
  await start()
  await accept.waitFor()
  await page.evaluate(() => {
    const write = Storage.prototype.setItem
    Storage.prototype.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError')
    }
    window.resume = () => (Storage.prototype.setItem = write)
  })
  await press('Accept addition')
  await button('Retry save').waitFor()
  assert.deepEqual(await read(), original)
  assert.equal(await draft.inputValue(), original.draft)
  await page.evaluate(() => window.resume())
  await press('Retry save')
  await start()
  await press('Accept addition')
  await page.getByText('Not saved to SQLite', { exact: true }).waitFor()
  await page.waitForFunction(() => document.activeElement.matches('.editor'))
  await page.screenshot({ path: join(output, 'mock-accepted.png') })
  const saved = await read()
  assert.deepEqual(saved.base, original.base)
  assert.deepEqual(saved.previous, { draft: original.draft, outdated: false })
  assert.ok(saved.draft.startsWith(original.draft + '\n\n## Simulated'))
  await page.reload()
  page.once('dialog', (d) => d.accept())
  await press('Restore previous draft')
  assert.equal((await read()).draft, original.draft)
  await start()
  await accept.waitFor()
  const other = { ...original, draft: 'Different window' }
  await store(other) // Same document deliberately receives no storage event.
  await press('Accept addition')
  await button('Reload session').waitFor()
  assert.deepEqual(await read(), other)
  await page.reload()
  await start()
  const external = await context.newPage()
  await external.goto(page.url())
  await external.evaluate((k) => localStorage.removeItem(k), key)
  await button('Reload session').waitFor()
  assert.equal(await page.locator('.mock').count(), 0)
  assert.deepEqual(errors, [])
  console.log('Offline simulation passed', context.browser()?.version(), new Date().toISOString())
} finally {
  await context.close()
}
