// Build with python3 src/build.py, then run node tests/release.cjs.
// Playwright uses fresh Chromium contexts. Set CHROME to use a local binary.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')
const { once } = require('node:events')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright')

const root = path.resolve(__dirname, '..')
const offline = pathToFileURL(path.join(root, 'build', 'RIFTBOUND.html')).href
const files = new Set(['index.html', 'lab.js', 'studio.js', 'shared.js', 'scan.js'])

function serve(req, res) {
  const name = new URL(req.url, 'http://127.0.0.1').pathname.slice(1) || 'index.html'
  if (req.method !== 'GET' || !files.has(name)) return res.writeHead(404).end()
  const type = name.endsWith('.js') ? 'text/javascript' : 'text/html'
  res.writeHead(200, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(fs.readFileSync(path.join(root, 'dist', name)))
}

const paint = page => page.evaluate(() => new Promise(done =>
  requestAnimationFrame(() => requestAnimationFrame(() => done()))))

// Resolve the pointer target after layout, including a mobile header or overlay.
async function press(page, selector, mobile) {
  const [x, y] = await page.evaluate(s => {
    const el = document.querySelector(s)
    const rect = el.getBoundingClientRect()
    const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2
    if (!rect.width || !rect.height || !el.contains(document.elementFromPoint(x, y))) {
      throw Error('Hidden or covered control: ' + s)
    }
    return [x, y]
  }, selector)
  if (mobile) await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
  await paint(page)
}

async function check(browser, site, mobile) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }
  const context = await browser.newContext({
    viewport, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce',
    offline: site === offline, serviceWorkers: 'block', locale: 'zh-CN'
  })
  const errors = [], requested = new Set()
  try {
    await context.route('**/*', route => {
      const target = route.request().url(), url = new URL(target)
      if (site === offline && target === offline) return route.continue()
      if (site !== offline && url.origin === new URL(site).origin) {
        const name = url.pathname.slice(1) || 'index.html'
        if (files.has(name)) {
          requested.add(name)
          return route.continue()
        }
      }
      errors.push('Blocked unexpected request: ' + url.origin)
      return route.abort()
    })
    const page = await context.newPage()
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(site)
    await page.evaluate(async () => {
      await document.fonts.ready
      await document.querySelector('#fieldGuide img').decode()
    })
    await paint(page)
    if (site !== offline) assert.deepEqual([...requested].sort(), ['index.html', 'lab.js'])
    const original = await page.evaluate(() => pack())
    const click = selector => press(page, selector, mobile)
    const fits = () => page.evaluate(() => {
      const readout = document.getElementById('mReadout').getBoundingClientRect()
      return document.documentElement.scrollWidth <= innerWidth &&
        readout.height > 0 && readout.bottom <= innerHeight + 1
    })
    if (mobile) assert.ok(await fits(), 'phone readout')
    await click('#traceToggle')
    const trace = await page.evaluate(() => {
      const count = selector => [...document.querySelectorAll(selector)]
        .filter(el => el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility === 'visible').length
      return {
        nodes: count('#traceMap .traceNode'),
        arrows: count('#traceMap .arrow'),
        damage: [...document.querySelectorAll('#traceSteps strong')].map(el => el.textContent)
      }
    })
    assert.deepEqual(trace, { nodes: 2, arrows: 2, damage: ['230.3', '216.5', '174.1'] })
    await click('#tracePlay')
    if (mobile) {
      await page.setViewportSize({ width: 844, height: 390 })
      await paint(page)
      assert.ok(await fits(), 'landscape readout')
      await page.setViewportSize(viewport)
      await paint(page)
    }
    assert.match(await page.evaluate(() => document.querySelector('#traceInfo').innerText), /第 2 跳 · 头部/)
    await click('#traceEdit')
    await page.keyboard.press('Escape')
    await paint(page)
    assert.equal(await page.evaluate(() => document.activeElement.id), 'traceEdit')
    await page.keyboard.press('Escape')
    await paint(page)
    assert.equal(await page.evaluate(() => document.activeElement.id), 'traceToggle')
    assert.deepEqual(await page.evaluate(() => pack()), original)

    // Loading the studio exercises the split script and the embedded bundle.
    const backup = await page.evaluate(async () => {
      await openStudio('backup')
      const dialog = document.querySelector('#rbStudio[open]')
      const ui = dialog.firstElementChild.shadowRoot
      return ['[data-k="file"]', '[data-field="backups"]', '[data-k="recover"]']
        .every(s => ui.querySelector(s)?.getClientRects().length)
    })
    assert.ok(backup, 'backup and restore controls')
    if (site !== offline) assert.ok(requested.has('studio.js'))

    await page.evaluate(async () => {
      await openStudio('compare')
      const ui = document.querySelector('#rbStudio[open]').firstElementChild.shadowRoot
      ui.querySelector('[data-k="copyB"]').click()
    })
    await paint(page)
    await page.evaluate(() => {
      const editor = document.querySelector('#rbCopyEditor[open]')
      editor.querySelectorAll('.gear')[1].click()
      const select = document.getElementById('choice')
      select.value = [...select.options].find(o => o.label === '锁刃龙头盔α').value
      select.dispatchEvent(new Event('change', { bubbles: true }))
      select.form.requestSubmit()
    })
    await paint(page)
    assert.notDeepEqual(await page.evaluate(() => pack()), original)
    await page.evaluate(() => {
      const editor = document.getElementById('rbCopyEditor')
      const closed = new Promise(done => editor.addEventListener('close', () => done(), { once: true }))
      document.getElementById('rbFinishB').click()
      return closed
    })
    await paint(page)
    assert.deepEqual(await page.evaluate(() => pack()), original, 'editor returned to A')
    const scores = await page.evaluate(() => {
      const ui = document.querySelector('#rbStudio[open]').firstElementChild.shadowRoot
      return [...ui.querySelectorAll('.dscore i')].map(el => el.textContent)
    })
    assert.deepEqual(scores, ['191.3', '169.8'])
    assert.deepEqual(errors, [])
    console.log(site === offline ? 'offline' : 'dist', mobile ? 'phone' : 'desktop', 'passed')
  } finally {
    await context.close()
  }
}

async function main() {
  const server = http.createServer(serve)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  let browser
  try {
    const site = 'http://127.0.0.1:' + server.address().port + '/'
    browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true,
      args: ['--disable-background-networking', '--disable-gpu'] })
    for (const url of [site, offline]) {
      for (const mobile of [false, true]) await check(browser, url, mobile)
    }
  } finally {
    server.close()
    await browser?.close()
  }
}

main().catch(err => { console.error(err); process.exitCode = 1 })
