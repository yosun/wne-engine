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

export async function checkCorrectedGeometry(page) {
  const result = await page.evaluate(async () => {
    const { build } = await import('/browser.js')
    const path = [[0, 0, 0], [3, 0, 0], [0, 3, 1], [-1, 1, 4], [0, 0, 3], [0, 0, 0]]
    const from = 99.999999
    const to = 100
    const profile = [[from, from], [to, from], [to, to], [from, to]]
    const move = [-100, -100, -100]
    const extrude = profile => ({ type: 'extrude', from, to, profile, move })
    const loft = profile => ({ type: 'loft', sections: [{ y: from, profile }, { y: to, profile }], move })
    const { parts: [tube, ...thin] } = await build({ version: 2, parts: {
      tube: { type: 'tube', radius: 0.1, segments: 8, path },
      extrusion: extrude(profile),
      reversedExtrusion: extrude(profile.toReversed()),
      loft: loft(profile),
      reversedLoft: loft(profile.toReversed())
    } })

    // Cut the closing span at its midpoint, perpendicular to the path.
    // Adjacent spans and the tube's end miters lie outside this section.
    let clearance = Infinity
    let outerRadius = 0
    const radialPoint = index => [
      tube.position[index * 3], tube.position[index * 3 + 1], tube.position[index * 3 + 2] - 1.5
    ]
    for (let i = 0; i < tube.index.length; i += 3) {
      const corners = Array.from(tube.index.subarray(i, i + 3), radialPoint)
      const cut = []
      for (let j = 0; j < 3; j++) {
        const [ax, ay, az] = corners[j]
        const [bx, by, bz] = corners[(j + 1) % 3]
        if (az * bz >= 0) continue
        const t = az / (az - bz)
        cut.push([ax + t * (bx - ax), ay + t * (by - ay)])
      }
      if (cut.length !== 2 || cut.some(p => Math.hypot(...p) > 0.2)) continue
      const [[ax, ay], [bx, by]] = cut
      const dx = bx - ax
      const dy = by - ay
      const closest = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy)))
      clearance = Math.min(clearance, Math.hypot(ax + closest * dx, ay + closest * dy))
      outerRadius = Math.max(outerRadius, Math.hypot(ax, ay), Math.hypot(bx, by))
    }
    return {
      clearance, outerRadius,
      thin: thin.map(({ name, position, index }) => ({
        name, triangles: index.length / 3,
        bounds: [0, 1, 2].map(axis => {
          const coords = position.filter((_, i) => i % 3 === axis)
          return [Math.min(...coords), Math.max(...coords)]
        })
      }))
    }
  })
  assert.ok(Math.abs(result.clearance - 0.1 * Math.cos(Math.PI / 8)) < 0.001,
    'Unexpected tube clearance ' + result.clearance)
  assert.ok(Math.abs(result.outerRadius - 0.1) < 0.001, 'Unexpected tube radius ' + result.outerRadius)
  assert.equal(result.thin.length, 4)
  for (const { name, triangles, bounds } of result.thin) {
    assert.equal(triangles, 12, name)
    for (const [min, max] of bounds) {
      assert.ok(Math.abs(min + 1e-6) < 1e-12 && Math.abs(max) < 1e-12, name + ' bounds')
    }
  }
  return { clearance: result.clearance, outerRadius: result.outerRadius, thinProfiles: result.thin.length }
}
