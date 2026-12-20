import { checkCorrectedGeometry, checkV2 } from './v2.mjs'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'

const root = new URL('../', import.meta.url)
const { worker } = JSON.parse(await readFile(new URL('engine.json', root)))
const scripts = new Map(await Promise.all(['browser.js', worker.file].map(async path => [
  '/' + path, await readFile(new URL(path, root))
])))
const server = createServer((request, response) => {
  if (request.url === '/') {
    response.writeHead(200, { 'Content-Type': 'text/html' })
    response.end('<!doctype html><title>WNE Engine browser test</title>')
  } else if (scripts.has(request.url)) {
    response.writeHead(200, { 'Content-Type': 'text/javascript' })
    response.end(scripts.get(request.url))
  } else {
    response.writeHead(404).end()
  }
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const origin = 'http://127.0.0.1:' + server.address().port

try {
  for (const [name, driver] of Object.entries({ chromium, webkit })) {
    const browser = await driver.launch()
    try {
      const page = await browser.newPage()
      const requested = new Set()
      await page.route('**/*', route => {
        const url = route.request().url()
        requested.add(url)
        return url.startsWith(origin + '/') ? route.continue() : route.abort()
      })
      await page.goto(origin)
      const output = await page.evaluate(async () => {
        const { buildForms, EngineError } = await import('/browser.js')
        const units = forms => 'units("mm")\n' + forms
        const box = units('box1 = box(100, 200, 300)')
        const [part] = await buildForms(box)
        const full = await buildForms(box, {
          all: true, programs: { marker: 'vertex(px(box1,0),py(box1,0),pz(box1,0));' }
        })

        async function errorFor(forms) {
          try {
            await buildForms(units(forms))
            return null
          } catch (error) {
            return error instanceof EngineError ? error.code : error.name
          }
        }

        function volume({ position, index }) {
          let result = 0
          for (let i = 0; i < index.length; i += 3) {
            const [a, b, c] = index.subarray(i, i + 3)
            const [x, y, z] = position.subarray(3 * a, 3 * a + 3)
            const [u, v, w] = position.subarray(3 * b, 3 * b + 3)
            const [r, s, t] = position.subarray(3 * c, 3 * c + 3)
            result += x * (v * t - w * s) + y * (w * r - u * t) + z * (u * s - v * r)
          }
          return Math.abs(result) * 1e6 / 6
        }

        const sweeps = []
        for (const [halfThickness, twist] of [[5, 360], [5, -360], [1, 360]]) {
          const shape = 'strip = sweep([(-50,-'+halfThickness+'),(50,-'+halfThickness+'),(50,'+halfThickness+'),(-50,'+halfThickness+')],[(0,0,0),(0,0,600)],twist='+twist+')'
          const [strip] = await buildForms(units(shape))
          sweeps.push(volume(strip))
        }
        const lower = '[(0,0),(80,0),(80,10),(10,10),(10,60),(0,60)]'
        const turned = '[(0,0),(40,69),(31,74),(-4,14),(-47,39),(-52,30)]'
        const errors = [
          await errorFor('broken = loft([(0,'+lower+'),(80,'+turned+')])'),
          await errorFor('hollow = box(100,100,100) | cut(cyl(20,99.999,segs=8)) | move(0,0,100000)'),
          await errorFor('bad = unsupported(1)')
        ]
        const controller = new AbortController()
        const pending = buildForms(box, { signal: controller.signal })
        controller.abort()
        const aborted = await pending.then(() => false, error => error.name === 'AbortError')
        return {
          typed: part.position instanceof Float32Array && part.normal instanceof Float32Array && part.index instanceof Uint32Array,
          triangles: part.index.length / 3,
          custom: full.parts.map(value => [value.name, Boolean(value.custom)]),
          graph: full.graph, sweeps, errors, aborted,
          recovered: (await buildForms(box))[0].name === 'box1'
        }
      })
      assert.equal(output.typed, true)
      assert.equal(output.triangles, 12)
      assert.deepEqual(output.custom, [['box1', false], ['marker', true]])
      assert.equal(output.graph, null)
      for (const [i, expected] of [600, 600, 120].entries()) {
        assert.ok(Math.abs(output.sweeps[i] / expected - 1) < 0.005, 'Sweep volume '+output.sweeps[i])
      }
      assert.deepEqual(output.errors, ['input', 'input', 'input'])
      assert.equal(output.aborted, true)
      assert.equal(output.recovered, true)
      const edit = await checkV2(page)
      const corrected = await checkCorrectedGeometry(page)
      assert(requested.has(origin + '/' + worker.file))
      assert([...requested].every(url => url.startsWith(origin + '/')))
      console.log(name, browser.version(), output, { edit, corrected })
    } finally {
      await browser.close()
    }
  }
} finally {
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
}
