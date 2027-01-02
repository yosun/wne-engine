import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

// Exercise the Pages artifact under the repository path, without an external server.
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const root = 'https://yosun.github.io/wne-engine/'
  await page.route('**/*', async route => {
    const url = route.request().url()
    if (!url.startsWith(root)) return route.abort()
    const path = url.slice(root.length).replace(/\/$/, '/index.html')
    await route.fulfill({ path: '_site/' + path })
  })
  await page.goto(root + 'examples/')
  await page.waitForFunction(() => document.querySelector('#built').textContent === '15')
  await page.locator('#height').press('ArrowUp')
  await page.waitForFunction(() => document.querySelector('#built').textContent === '1')
  assert.equal(await page.locator('#reused').textContent(), '14')
  assert.equal(await page.locator('#size').textContent(), '49 cm')
  const { worker } = JSON.parse(await readFile('engine.json'))
  assert.equal(page.workers()[0].url(), root + worker.file)
} finally {
  await browser.close()
}
