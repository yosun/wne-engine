import assert from 'node:assert/strict'

export async function checkV2(page) {
  const result = await page.evaluate(async () => {
    const { build, createSession, EngineError } = await import('/browser.js')
    const geometry = {
      version: 2, seed: 42,
      components: {
        pillar: { params: { height: 2 }, part: { type: 'box', size: [0.2, '$height', 0.2] } }
      },
      parts: {
        west: { use: 'pillar', move: [-1, 1, 0] },
        east: { use: 'pillar', args: { height: 3 }, move: [1, 1.5, 0] },
        marker: { type: 'mesh', code: 'vertex(px(east,0),py(east,0),pz(east,0));' },
        sample: { type: 'mesh', code: 'vertex(rand(),0,0);' }
      }
    }
    const get = (result, name) => result.parts.find(part => part.name === name)
    const same = (a, b) => JSON.stringify(a.parts) === JSON.stringify(b.parts)
    const reason = promise => promise.then(() => 'resolved',
      error => error instanceof EngineError ? error.code : error.name)

    const meshOnly = await build({
      version: 2,
      parts: { tile: { type: 'mesh', code: 'vertex(0,0,0);vertex(0,0,1);vertex(1,0,0);tri(0,1,2);' } }
    })
    const collapsed = await reason(build({
      version: 2,
      parts: { bad: { type: 'mesh', code: 'vertex(0,0,0);vertex(1,0,0);vertex(2,0,0);tri(0,1,2);' } }
    }))
    const batch = await build({
      version: 2,
      components: { flag: { params: { offset: 1 }, part: { type: 'mesh', code: 'vertex(offset,0,0);' } } },
      parts: Object.fromEntries(Array.from({ length: 17 }, (_, offset) =>
        ['mark' + offset, { use: 'flag', args: { offset } }]))
    })
    const rotated = await build({
      version: 2, parts: { beam: { type: 'box', size: [1, 3, 2], rotate: [0, 0, Math.PI / 2] } }
    })
    const rotatedX = rotated.parts[0].position.filter((_, i) => i % 3 === 0)
    const session = createSession()
    const first = await session.build(geometry)
    const east = get(first, 'east')
    const heights = east.position.filter((_, i) => i % 3 === 1)
    // A transferred or modified result must not corrupt the worker's cache.
    east.position.fill(99)
    structuredClone(east.normal, { transfer: [east.normal.buffer] })
    const original = await build(geometry)
    const unchanged = await session.build(geometry)
    const invalid = await reason(session.build({ ...geometry, parts: { ...geometry.parts,
      east: { type: 'box', size: [0, 1, 1] } } }))
    const recovered = await session.build(geometry)
    geometry.parts.east.args.height = 4
    geometry.parts.east.move[1] = 2
    const edited = await session.build(geometry)
    const cold = await build(geometry)
    const marker = get(edited, 'marker').position
    const followsInput = marker.every((value, i) => value === get(edited, 'east').position[i])
    geometry.seed++
    const seeded = await session.build(geometry)
    const source = 'units("mm")\npost = box(100, 100, 600)'
    const forms = await session.buildForms(source)
    const repeated = await session.buildForms(source)

    const superseded = reason(session.build(geometry))
    const latest = await session.build(geometry)
    const controller = new AbortController()
    const abort = reason(session.build(geometry, { signal: controller.signal }))
    controller.abort()
    const restarted = await session.build(geometry)
    const disposed = reason(session.build(geometry))
    session.dispose()
    session.dispose()
    return {
      collapsed, batch: batch.parts.map(part => part.position[0]),
      rotatedWidth: Math.max(...rotatedX) - Math.min(...rotatedX),
      meshOnly: [meshOnly.parts.length, meshOnly.stats.triangles],
      heights: [Math.min(...heights), Math.max(...heights)],
      first: first.stats, unchanged: unchanged.stats, edited: edited.stats, invalid,
      recovery: recovered.stats,
      identical: same(unchanged, original) && same(recovered, original) && same(edited, cold)
        && same(seeded, await build(geometry)) && same(seeded, latest) && same(latest, restarted),
      followsInput, changedSeed: get(seeded, 'sample').position[0] !== get(edited, 'sample').position[0],
      seeded: seeded.stats,
      forms: [forms.stats.built, repeated.stats.reused],
      cancelled: [await superseded, await abort, await disposed, await reason(session.build(geometry))]
    }
  })
  const names = ['east', 'marker', 'sample', 'west']
  assert.equal(result.collapsed, 'input')
  assert.deepEqual(result.batch, Array.from({ length: 17 }, (_, i) => i))
  assert.equal(result.rotatedWidth, 3)
  assert.deepEqual(result.seeded.built.sort(), ['marker', 'sample'])
  assert.deepEqual(result.seeded.reused.sort(), ['east', 'west'])
  assert.deepEqual(result.meshOnly, [1, 1])
  assert.deepEqual(result.heights, [0, 3])
  assert.deepEqual(result.first.built.sort(), names)
  assert.deepEqual(result.first.reused, [])
  assert.equal(result.first.triangles, 24)
  assert(result.first.bytes > 0 && result.first.fuel > 0)
  for (const stats of [result.unchanged, result.recovery]) {
    assert.deepEqual(stats.reused.sort(), names)
    assert.deepEqual(stats.built, [])
    for (const key of ['triangles', 'bytes', 'fuel']) assert.equal(stats[key], result.first[key])
  }
  assert.deepEqual(result.edited.built.sort(), ['east', 'marker'])
  assert.deepEqual(result.edited.reused.sort(), ['sample', 'west'])
  assert.equal(result.invalid, 'input')
  assert(result.identical && result.followsInput && result.changedSeed)
  assert.deepEqual(result.forms, [['post'], ['post']])
  assert.deepEqual(result.cancelled, ['AbortError', 'AbortError', 'AbortError', 'runtime'])
  return result.edited
}
