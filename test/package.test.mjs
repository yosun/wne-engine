import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { workerURL } from '../browser.js'

const root = new URL('../', import.meta.url)
const read = name => readFile(new URL(name, root))

test('the runtime and version agree with the release manifest', async () => {
  const pkg = JSON.parse(await read('package.json'))
  const pin = JSON.parse(await read('engine.json'))
  assert.equal(pkg.version, pin.version)
  assert.equal(pkg.exports['./worker.js'], './' + pin.worker.file)
  assert.equal(workerURL, new URL(pin.worker.file, root).href)
  const bytes = await read(pin.worker.file)
  assert.equal(bytes.length, pin.worker.bytes)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), pin.worker.sha256)
  assert.equal(pkg.dependencies, undefined)
})

test('npm pack includes only the browser distribution', async () => {
  const pin = JSON.parse(await read('engine.json'))
  const [packed] = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
    cwd: root, encoding: 'utf8'
  }))
  assert.equal(packed.version, pin.version)
  assert.deepEqual(packed.files.map(file => file.path).sort(), [
    'API.md', 'NOTICE.md', 'README.md', 'browser.d.ts', 'browser.js',
    pin.worker.file, 'engine.json', 'package.json'
  ].sort())
})
