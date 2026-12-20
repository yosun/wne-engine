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

test('a timed out session terminates the worker and ignores late messages', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { createSession } = await import('../browser.js')
  const workers = []
  const original = Object.getOwnPropertyDescriptor(globalThis, 'Worker')
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'Worker', original)
    else delete globalThis.Worker
  })
  globalThis.Worker = class {
    constructor() { workers.push(this) }
    postMessage() { this.respond = this.onmessage }
    terminate() { this.stopped = true }
  }
  const session = createSession()
  const document = { version: 2, parts: { post: { type: 'box', size: [1, 1, 1] } } }
  const timedOut = assert.rejects(session.build(document), { code: 'timeout' })
  t.mock.timers.tick(11_999)
  assert(!workers[0].stopped)
  t.mock.timers.tick(1)
  await timedOut
  assert(workers[0].stopped)
  const pending = session.build(document)
  assert.equal(workers.length, 2)
  workers[0].respond({ data: { error: 'late' } })
  const output = { parts: [], graph: null, stats: { built: ['post'] } }
  workers[1].respond({ data: output })
  assert.equal(await pending, output)
  assert(!workers[1].stopped)
  session.dispose()
  assert(workers[1].stopped)
})
