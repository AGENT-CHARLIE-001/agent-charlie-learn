import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const dist = join(import.meta.dirname, 'dist')
const output = join(import.meta.dirname, 'test-output')
const fixtures = join(import.meta.dirname, '../tests/fixtures/docker')
const lesson = JSON.parse(await readFile(join(fixtures, 'lesson.json'), 'utf8'))
const key = 'charlie.manual.v1'
const errors = []
await mkdir(output, { recursive: true })
const profile = await mkdtemp(join(tmpdir(), 'charlie-recovery-'))
let context, page, url
async function launch() {
  context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    viewport: { width: 280, height: 680 },
    args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
  })
  context.setDefaultTimeout(8000)
  await context.setOffline(true)
  if (!url) {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
    url = new URL('/index.html', worker.url()).href
  }
  page = await context.newPage()
  page.on('pageerror', () => errors.push('Page error'))
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push('Unexpected network request')
  })
  page.on('console', (msg) => {
    if (msg.text().includes('synthetic-canary')) errors.push('Corrupt session logged')
  })
  await page.goto(url)
}

const field = (name) => page.getByRole('textbox', { name, exact: true })
const button = (name) => page.getByRole('button', { name, exact: true })
const press = (name) => button(name).press('Enter')
const raw = () => page.evaluate((k) => localStorage.getItem(k), key)
const saved = async () => JSON.parse(await raw())
async function capture(name) {
  await page.screenshot({ path: join(output, name + '.png'), fullPage: true })
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    name + ' overflows at 280px',
  )
}

async function decide(name, accept) {
  let asked = false
  page.once('dialog', async (dialog) => {
    asked = dialog.type() === 'confirm'
    await (accept ? dialog.accept() : dialog.dismiss())
  })
  await press(name)
  assert.ok(asked, 'Missing confirmation for ' + name)
}

async function download(action = 'Download recovery JSON') {
  const pending = page.waitForEvent('download')
  await press(action)
  const file = await pending
  assert.match(file.suggestedFilename(), /\.json$/i)
  return readFile(await file.path(), 'utf8')
}

async function backup(step) {
  const before = await raw()
  const expected = JSON.parse(before)
  assert.equal(expected.step, step)
  assert.equal(await button('Retry save').count(), 0)
  assert.ok(await button('Backup session').isVisible(), 'Missing normal backup on step ' + step)
  const data = await download('Backup session')
  assert.deepEqual(JSON.parse(data), expected)
  assert.ok(!data.includes('unrelated-canary'))
  assert.equal(await raw(), before)
  assert.ok(await button('Backup session').evaluate((el) => document.activeElement === el))
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.screenshot({ path: join(output, 'backup-step-' + step + '.png') })
  return expected
}

async function failWrites() {
  await page.evaluate((k) => {
    const original = Storage.prototype.setItem
    window.resumeWrites = () => {
      Storage.prototype.setItem = original
    }
    Storage.prototype.setItem = function (name, data) {
      if (name !== k) return original.call(this, name, data)
      throw new DOMException('Synthetic quota failure', 'QuotaExceededError')
    }
  }, key)
}

async function retry() {
  await page.evaluate(() => window.resumeWrites())
  await press('Retry save')
  await button('Retry save').waitFor({ state: 'hidden' })
}

async function timeAutosave() {
  // Large valid SVG comment pads an otherwise tiny, decodable image.
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"><!--' + 'x'.repeat(950000) + '--></svg>'
  await page.locator('input[type=file]').setInputFiles({
    name: 'large.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(svg),
  })
  await button('Remove large.svg').waitFor()
  const note = field('Personal notes')
  await note.fill('')
  // Capture starts before React's input handler. End after a successful synchronous write.
  await page.evaluate((k) => {
    const original = Storage.prototype.setItem
    let start
    window.samples = []
    document.addEventListener(
      'input',
      () => {
        start = performance.now()
      },
      true,
    )
    Storage.prototype.setItem = function (name, data) {
      original.call(this, name, data)
      if (name === k && start !== undefined) window.samples.push(performance.now() - start)
      start = undefined
    }
  }, key)
  const phrase = '0123456789'.repeat(3)
  await note.pressSequentially(phrase)
  const times = (await page.evaluate(() => window.samples)).sort((a, b) => a - b)
  assert.equal(times.length, phrase.length)
  const data = await raw()
  assert.equal(JSON.parse(data).notes[0].body, phrase)
  console.log('Input to localStorage write', {
    bytes: Buffer.byteLength(data),
    samples: times.length,
    medianMs: (times[14] + times[15]) / 2,
    p95Ms: times[28],
    maxMs: times[29],
  })
}

try {
  await launch()
  await failWrites()
  await field('Course').fill(lesson.course)
  assert.equal(JSON.parse(await download()).course, lesson.course)
  await retry()
  await field('Section').fill(lesson.section)
  await field('Lecture').fill(lesson.lecture)
  await field('Lecture URL').fill(lesson.url)
  await page.evaluate(() => localStorage.setItem('unrelated', 'unrelated-canary'))
  await backup(0)
  await press('Start session')
  await field('Personal notes').waitFor()
  for (const time of ['', '01:02', '12:59:59', '60:00', '00:60', '01:60:00', '01:0२', '२:01:02']) {
    await field('Timestamp').fill(time)
    assert.equal(
      await field('Timestamp').evaluate((el) => el.validity.valid),
      ['', '01:02', '12:59:59'].includes(time),
      time,
    )
  }
  await field('Timestamp').fill('')
  const before = await saved()
  await failWrites()
  const body = 'Host port → container port'
  await field('Timestamp').fill('02:15')
  await field('Personal notes').fill(body)
  const code = await readFile(join(fixtures, 'server.py'))
  const image = await readFile(join(fixtures, 'ports.svg'))
  const pdf = Buffer.from('%PDF-1.4\nsynthetic metadata only')
  await page.locator('input[type=file]').setInputFiles([
    { name: 'server.py', mimeType: 'text/plain', buffer: code },
    { name: 'ports.svg', mimeType: 'image/svg+xml', buffer: image },
    { name: 'sheet.pdf', mimeType: 'application/pdf', buffer: pdf },
  ])
  await button('Remove sheet.pdf').waitFor()
  await press('Retry save')
  await press('Retry save')
  await page.getByRole('alert').first().waitFor()
  assert.ok(!(await page.locator('body').innerText()).includes('Saved in Chrome'))
  assert.deepEqual(await saved(), before)
  await capture('recovery-unsaved')
  const recovery = JSON.parse(await download())
  assert.deepEqual(recovery, {
    ...before,
    notes: [{ time: '02:15', body }],
    files: [
      { name: 'server.py', size: code.length, text: code.toString() },
      {
        name: 'ports.svg',
        size: image.length,
        image: 'data:image/svg+xml;base64,' + image.toString('base64'),
      },
      { name: 'sheet.pdf', size: pdf.length },
    ],
  })
  await retry()
  assert.deepEqual(await saved(), recovery)
  await page.reload()
  assert.equal(await field('Personal notes').inputValue(), body)
  assert.deepEqual(await backup(1), recovery)
  await press('Preview inputs')
  assert.deepEqual((await backup(2)).files, recovery.files)
  await press('Enlarge ports.svg')
  await page.getByRole('dialog').waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.ok(await button('Enlarge ports.svg').evaluate((el) => document.activeElement === el))
  await press('Create draft')
  const manual = 'My manual answer → port 9090.\n\nKeep this text exactly.\n'
  await field('Draft').fill(manual)
  assert.equal((await backup(3)).draft, manual)
  await press('Back')
  await press('Remove server.py')
  const old = await saved()
  await decide('Create draft', false)
  assert.deepEqual(await saved(), old)
  await failWrites()
  await decide('Create draft', true)
  await page.getByRole('alert').first().waitFor()
  assert.equal(JSON.parse(await download()).draft, manual)
  assert.deepEqual(await saved(), old)
  await retry()
  await decide('Create draft', true)
  const generated = await field('Draft').inputValue()
  assert.ok(generated.includes(body) && !generated.includes(manual))
  await page.reload()
  await button('Restore previous draft').waitFor()
  await capture('recovery-rebuilt')
  await context.close()
  await launch()
  assert.equal(await field('Draft').inputValue(), generated)
  await decide('Restore previous draft', false)
  assert.equal(await field('Draft').inputValue(), generated)
  await decide('Restore previous draft', true)
  await page.reload()
  assert.equal(await field('Draft').inputValue(), manual)
  await page.getByText('Inputs changed', { exact: true }).waitFor()
  await capture('recovery-restored')
  const restored = await saved()
  assert.equal(restored.previous.draft, generated)
  assert.deepEqual(await backup(3), restored)
  await failWrites()
  const revised = manual + 'Final note'
  await field('Draft').fill(revised)
  assert.deepEqual(JSON.parse(await download()), { ...restored, draft: revised })
  await retry()
  assert.equal((await saved()).draft, revised)

  // Exercise JSON parsing and nested structural validation separately.
  for (const invalid of ['synthetic-canary', JSON.stringify({ ...old, notes: [null] })]) {
    await page.evaluate(([k, data]) => localStorage.setItem(k, data), [key, invalid])
    await page.reload()
    await button('Reset session').waitFor()
    assert.equal(await download(), invalid)
    await decide('Reset session', false)
    assert.equal(await raw(), invalid)
    await capture('recovery-reset')
    await decide('Reset session', true)
    assert.equal(await field('Course').inputValue(), '')
    assert.notEqual(await raw(), invalid)
  }
  await page.evaluate(([k, data]) => localStorage.setItem(k, JSON.stringify(data)), [key, before])
  await page.reload()
  await field('Personal notes').waitFor()
  await timeAutosave()
  assert.deepEqual(errors, [])
  console.log(
    'PASS offline recovery and full restart',
    context.browser()?.version(),
    new Date().toISOString(),
  )
} finally {
  await context?.close()
  await rm(profile, { recursive: true, force: true, maxRetries: 3 })
}
