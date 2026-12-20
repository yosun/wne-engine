import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'

const data = JSON.parse(await readFile(new URL('./results.json', import.meta.url)))
const pin = JSON.parse(await readFile(new URL('./v1/engine.json', import.meta.url)))
const { geometryAssets, corpus, historicalWarmBuild, bob013, twistAccuracy, wne102Replay } = data

async function measure(file, expected) {
  const bytes = await readFile(file)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), expected.sha256)
  assert.equal(bytes.length, expected.bytes)
  const gzipBytes = gzipSync(bytes).length
  if (process.versions.zlib === geometryAssets.zlib) assert.equal(gzipBytes, expected.gzipBytes)
  return { bytes: bytes.length, gzipBytes }
}

const worker = await measure(new URL('./v1/' + pin.worker.file, import.meta.url), geometryAssets.wne102Worker)
const referencePath = process.argv[2]
const reference = referencePath ? await measure(referencePath, geometryAssets.sculta047Wasm) : null
assert.equal(pin.worker.sha256, geometryAssets.wne102Worker.sha256)

function median(values) {
  const sorted = values.toSorted((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}
const geometricMean = values => Math.exp(values.reduce((sum, value) => sum + Math.log(value), 0) / values.length)
const ratio = historicalWarmBuild.libraries.map(row => median(row.scultaSamplesMs) / median(row.wneSamplesMs))
assert.equal(ratio.length, corpus.libraries)
const timing = data.browserWorkerTiming
assert.equal(timing.files['/wne.js'], pin.worker.sha256)
assert.equal(timing.files['/assets/sculta-NBQIujV5.wasm'], geometryAssets.sculta047Wasm.sha256)
const [first, second] = timing.runs
const browserWorker = first.map(({ browser, version, rows }) => {
  const repeated = second.find(entry => entry.browser === browser && entry.version === version).rows
  assert.equal(rows.length, corpus.libraries)
  assert.equal(repeated.length, rows.length)
  const ratios = rows.map((row, i) => {
    const next = repeated[i]
    assert.equal(next.sha256, row.sha256)
    for (const run of [row, next]) {
      assert.deepEqual(run.geometry.wne, run.geometry.sculta)
      assert.equal(run.wne.length, timing.measuredRounds)
      assert.equal(run.sculta.length, timing.measuredRounds)
    }
    return median([...row.sculta, ...next.sculta]) / median([...row.wne, ...next.wne])
  })
  return { browser, librariesFaster: ratios.filter(value => value > 1).length, geometricMean: geometricMean(ratios) }
})
const unsupported = Object.values(bob013.failedAt).reduce((sum, value) => sum + value, 0)
assert.equal(bob013.unchangedDeclarations + unsupported, corpus.definitions)
assert.equal(corpus.states, wne102Replay.states)
assert(wne102Replay.browsers.every(row => row.matching === corpus.states))
const active = twistAccuracy.observations.filter(row => row.workerPath === pin.worker.path)
assert.equal(active.length, 2)
const errors = active.flatMap(row => {
  assert.equal(row.output.length, twistAccuracy.inputs.length)
  return row.output.map((result, i) => {
    assert(result.triangles > 0)
    return 100 * Math.abs(result.mm3 / twistAccuracy.inputs[i].expectedMm3 - 1)
  })
})
console.log(JSON.stringify({
  node: process.version,
  zlib: process.versions.zlib,
  measured: { worker, reference },
  recordedGzipRatio: geometryAssets.sculta047Wasm.gzipBytes / geometryAssets.wne102Worker.gzipBytes,
  browserWorker,
  historicalWarmBuild: { fasterLibraries: ratio.filter(value => value > 1).length, geometricMean: geometricMean(ratio), min: Math.min(...ratio), max: Math.max(...ratio) },
  bobUnchangedPercent: 100 * bob013.unchangedDeclarations / corpus.definitions,
  auditedSweepWorstErrorPercent: Math.max(...errors)
}, null, 2))
