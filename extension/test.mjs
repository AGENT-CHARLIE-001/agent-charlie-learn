import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'

const dist = join(import.meta.dirname, 'dist')
const fixtures = join(import.meta.dirname, '../tests/fixtures/docker')
const output = join(import.meta.dirname, 'test-output')
const lesson = JSON.parse(await readFile(join(fixtures, 'lesson.json'), 'utf8'))
const manifest = JSON.parse(await readFile(join(dist, 'manifest.json'), 'utf8'))
assert.deepEqual(manifest.host_permissions, ['http://127.0.0.1/*'])
assert.deepEqual(manifest.permissions, ['sidePanel'])
assert.equal(manifest.side_panel.default_path, 'index.html')
await mkdir(output, { recursive: true })

// Empty userDataDir creates a temporary profile, isolated from personal browsing.
const context = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  headless: true,
  viewport: { width: 360, height: 800 },
  args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
})
try {
  context.setDefaultTimeout(8000)
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
  const id = new URL(worker.url()).hostname
  assert.equal(
    await worker.evaluate(
      async () => (await chrome.sidePanel.getPanelBehavior()).openPanelOnActionClick,
    ),
    true,
  )
  await context.setOffline(true)
  const page = await context.newPage()
  const errors = []
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push('Unexpected outbound request')
  })
  page.on('pageerror', (error) => errors.push(error.message))
  const field = (name, tab = page) => tab.getByRole('textbox', { name, exact: true })
  const button = (name) => page.getByRole('button', { name, exact: true })
  async function capture(step) {
    await page.screenshot({ path: join(output, step + '.png'), fullPage: true })
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      step + ' overflows at 360px',
    )
  }

  await page.goto(`chrome-extension://${id}/${manifest.side_panel.default_path}`)
  await field('Course').waitFor()
  await capture('start')
  const start = button('Start session')
  if (await start.isEnabled()) await start.click()
  assert.ok(await field('Course').isVisible(), 'Empty submission should stay on setup')
  for (const key of ['Course', 'Section', 'Lecture']) {
    await field(key).fill(lesson[key.toLowerCase()])
  }
  await field('Lecture URL').fill('file:///lesson')
  await start.click()
  assert.ok(await field('Course').isVisible())
  await field('Lecture URL').fill(lesson.url)
  await start.press('Enter')
  await button('Preview inputs').click()
  await page.getByRole('alert').waitFor()
  const upload = page.locator('input[type=file]')
  await upload.setInputFiles({ name: 'large.txt', mimeType: 'text/plain', buffer: Buffer.alloc(64001) })
  await page.getByText(/Choose a text file/).waitFor()
  await field('Timestamp').fill('01:99')
  await field('Personal notes').fill('Check input validation')
  await button('Preview inputs').click()
  assert.ok(await field('Timestamp').isVisible())
  await field('Timestamp').fill('01:08')
  const note = 'EXPOSE alone did not publish the port.'
  await field('Personal notes').fill(note)
  await upload.setInputFiles(['server.py', 'Dockerfile', 'ports.svg'].map((f) => join(fixtures, f)))
  await page.getByText('server.py', { exact: false }).first().waitFor()
  await upload.setInputFiles(join(fixtures, 'server.py'))
  await page.getByText(/Duplicate filename/).waitFor()
  await page.reload()
  assert.equal(await field('Personal notes').inputValue(), note)
  const visibleAction = async (name) => {
    const box = await button(name).boundingBox()
    assert.ok(
      box && box.y >= 0 && box.y + box.height <= page.viewportSize().height,
      name + ' off screen',
    )
  }
  await visibleAction('Preview inputs')
  await capture('inputs')
  await button('Preview inputs').click()
  await button('Create draft').waitFor()
  await page.getByRole('img', { name: 'ports.svg' }).evaluate((image) => image.decode())
  await visibleAction('Create draft')
  await button('Enlarge ports.svg').click()
  const viewer = page.getByRole('dialog')
  await viewer.waitFor()
  await button('Zoom in').click()
  assert.ok(await viewer.locator('img').evaluate((img) => img.width > innerWidth))
  await page.keyboard.press('Escape')
  await viewer.waitFor({ state: 'hidden' })
  assert.equal(await button('Enlarge ports.svg').evaluate((el) => document.activeElement === el), true)
  const python = page.getByRole('region', { name: 'server.py' })
  assert.ok(await python.evaluate((el) => el.scrollWidth > el.clientWidth))
  assert.ok(await python.locator('.hljs-keyword').count())
  await button('Remove Dockerfile').click()
  assert.ok((await page.locator('body').innerText()).includes(note))
  await capture('preview')
  await button('Create draft').click()
  const draft = field('Draft')
  const text = await draft.inputValue()
  assert.ok(!text.includes('FROM python'))
  assert.ok(text.includes('ports.svg'))
  for (const value of [lesson.lecture, note, '01:08', 'class Greeting']) {
    assert.ok(text.includes(value), 'Missing from draft: ' + value)
  }
  const edited = text + '\nMy answer is 9090.'
  await draft.fill(edited)
  await capture('draft')
  await page.reload()
  assert.equal(await draft.inputValue(), edited)
  const other = await context.newPage()
  await other.goto(page.url())
  await field('Draft', other).waitFor()
  await draft.fill(edited + '!')
  await other.getByRole('button', { name: 'Reload session' }).click()
  assert.equal(await field('Draft', other).inputValue(), edited + '!')
  await other.close()
  await draft.fill(edited)
  const pending = page.waitForEvent('download')
  await button('Export Markdown').click()
  const file = await pending
  assert.match(file.suggestedFilename(), /\.md$/i)
  assert.equal((await readFile(await file.path(), 'utf8')).trimEnd(), edited)
  await button('Back').click()
  page.once('dialog', (dialog) => dialog.dismiss())
  await button('Create draft').click()
  await button('Resume draft').click()
  assert.equal(await draft.inputValue(), edited)
  await page.setViewportSize({ width: 280, height: 640 })
  await capture('narrow')
  await button('Back').click()
  await button('Remove server.py').click()
  await button('Resume draft').click()
  await page.reload()
  await page.getByText('Inputs changed', { exact: true }).waitFor()
  assert.equal(await draft.inputValue(), edited)
  let warned = false
  page.once('dialog', async (dialog) => {
    warned = /export/i.test(dialog.message())
    await dialog.dismiss()
  })
  await button('Export Markdown').click()
  assert.ok(warned)
  await button('Review changes').click()
  await button('Back').click()
  await field('Personal notes').fill('Updated note')
  await button('Preview inputs').click()
  page.once('dialog', (dialog) => dialog.accept())
  await button('Create draft').click()
  assert.match(await draft.inputValue(), /Updated note/)
  assert.ok(!(await draft.inputValue()).includes('class Greeting'))
  assert.equal(await page.getByText('Inputs changed', { exact: true }).count(), 0)
  await button('Back').click()
  await button('Back').click()
  await field('Personal notes').fill('One more note')
  await button('Resume draft').click()
  await page.getByText('Inputs changed', { exact: true }).waitFor()
  await visibleAction('Export Markdown')
  await capture('narrow-warning')
  page.once('dialog', (dialog) => dialog.accept())
  await button('Clear session').click()
  await field('Course').waitFor()
  await page.reload()
  assert.equal(await field('Course').inputValue(), '')
  // Simulate a browser storage quota error, then verify the next edit recovers.
  await page.evaluate(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function () {
      Storage.prototype.setItem = original
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    }
  })
  await field('Course').fill('Unsaved')
  await page.getByRole('alert').waitFor()
  assert.equal(await field('Course').inputValue(), 'Unsaved')
  await field('Course').fill('Recovered')
  await page.reload()
  assert.equal(await field('Course').inputValue(), 'Recovered')
  // Exercise the browser's panel container independently of the extension-page journey.
  await page.evaluate(async () => {
    const { id } = await chrome.windows.getCurrent()
    await chrome.sidePanel.open({ windowId: id })
  })
  await page.waitForFunction(async () => {
    const panels = await chrome.runtime.getContexts({ contextTypes: ['SIDE_PANEL'] })
    return panels.some((panel) => panel.documentUrl === location.href)
  })
  assert.deepEqual(errors, [])
  console.log('PASS offline extension page', context.browser()?.version(), new Date().toISOString())
} finally {
  await context.close()
}
