import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'

const data = JSON.parse(await readFile(new URL('./results.json', import.meta.url)))
const pin = JSON.parse(await readFile(new URL('../engine.json', import.meta.url)))
const { geometryAssets, corpus, historicalWarmBuild, bob013, twistAccuracy, wne102Replay } = data

async function measure(file, expected) {
  const bytes = await readFile(file)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), expected.sha256)
  assert.equal(bytes.length, expected.bytes)
  const gzipBytes = gzipSync(bytes).length
  if (process.versions.zlib === geometryAssets.zlib) assert.equal(gzipBytes, expected.gzipBytes)
  return { bytes: bytes.length, gzipBytes }
}

const worker = await measure(new URL('../' + pin.worker.file, import.meta.url), geometryAssets.wne102Worker)
const referencePath = process.argv[2]
const reference = referencePath ? await measure(referencePath, geometryAssets.sculta047Wasm) : null
assert.equal(pin.worker.sha256, geometryAssets.wne102Worker.sha256)

const median = values => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]
const ratio = historicalWarmBuild.libraries.map(row => median(row.scultaSamplesMs) / median(row.wneSamplesMs))
assert.equal(ratio.length, corpus.libraries)
const geometricMean = Math.exp(ratio.reduce((sum, value) => sum + Math.log(value), 0) / ratio.length)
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
  historicalWarmBuild: { fasterLibraries: ratio.filter(value => value > 1).length, geometricMean, min: Math.min(...ratio), max: Math.max(...ratio) },
  bobUnchangedPercent: 100 * bob013.unchangedDeclarations / corpus.definitions,
  auditedSweepWorstErrorPercent: Math.max(...errors)
}, null, 2))
