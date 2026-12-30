# Browser API

- **Native v2 documents** describe geometry for a browser application. Pass a `version: 2` object to `build` or `session.build`.
- **World recipes** use the WNE Recipe Format to describe an interactive 3D world. Pass the recipe’s Pipe text and geometry options to [`buildForms`](#wne-forms-v1). The Atlas player places the meshes, applies materials and behavior, and renders the world. [Recipe kit and schema](https://github.com/ai3d-dev/worldneverends)

## One build

```js
import { build } from 'wne-engine'

const { parts, stats } = await build({
  version: 2,
  parts: {
    marker: { type: 'mesh', code: 'vertex(0,0,0);vertex(0,0,1);vertex(1,0,0);tri(0,1,2);' }
  }
})
console.log(parts[0].position, stats.triangles)
```

`build(document, { signal }?)` creates one module worker and terminates it when the build ends. Use `createSession()` for repeated edits. Both accept plain structured data, with distances in metres, Y up and angles in radians. The optional integer seed defaults to zero. See [TypeScript declarations](browser.d.ts) for the full union of part types.

## Geometry document

| Field | Meaning |
| --- | --- |
| `version` | The number 2. |
| `seed` | Optional safe integer used by mesh programs. |
| `parts` | Map of 1–96 names to solids, mesh programs or component uses. |
| `components` | Optional map of up to 32 named templates, each with one part and up to 16 numeric parameters. |

Use names that begin with a letter and contain up to 48 ASCII letters, digits and underscores. Avoid prototype names. Omit unused fields. A component can contain a solid or mesh program. Component references cannot nest.

### Solids

| Type | Required properties | Optional shape controls |
| --- | --- | --- |
| `box` | `size: [x,y,z]` | `bevel`, `bevelSegments` |
| `cylinder` | `radius`, `height` | `segments` |
| `cone` | `radius`, `height` | `topRadius`, `segments` |
| `sphere` | `radius` | `segments`, `rings` |
| `torus` | `radius`, `tubeRadius` | `segments`, `rings` |
| `arch` | None | Scale the unit arch with `scale`. |
| `rock` | `radius` | — |
| `extrude` | `profile` of [x,z] points, `from` and `to` heights | — |
| `revolve` | `profile` of [radius,y] points | `segments` |
| `loft` | `sections` of `{ y, profile }` with [x,z] points | `exact` |
| `sheet` | `grid` of rows of [x,y,z] points, `thickness` | `wrap` |
| `tube` | `path`, `radius` | `segments` |
| `sweep` | `path`, `profile` of local [u,v] points | `twist`, `endScale` |

A path is a list of 2–48 [x,y,z] points, or a curve such as `{ type: 'bezier', points: [[0,0,0],[1,1,0],[2,0,0]], segments: 16 }`. A `nurbs` curve can also specify `degree` 2 or 3. Curves accept 3–48 segments. Tube cross sections accept 6–16 segments. Ordinary radial solids accept 3–32. To close a tube, repeat the first point at the end of the path. The worker aligns the rings at the seam by distributing the frame rotation along the loop.

Solids apply optional `scale`, `rotate` and `move` triples in that order. Rotation uses right-handed X, then Y, then Z angles. Choose `smooth` in radians or `flat: true`. Dimensions range from 0.000001 m to 100 m. Each translation component can reach ±100 m, each rotation component ±2π and scale values range from 0.001 to 100. Optional finish fields are `color` as [r,g,b] in [0,1], `uv: true` and `tangents: true`. Tangents imply UVs. The document can request up to eight UV chart sets and 32,768 numeric solid inputs after expansion.

### Components and mesh programs

```js
const geometry = {
  version: 2,
  components: {
    post: { params: { width: 0.1 }, part: { type: 'box', size: ['$width', 2, '$width'] } }
  },
  parts: {
    pier: { use: 'post', args: { width: 0.3 }, move: [0, 1, 0] },
    point: { type: 'mesh', code: 'vertex(px(pier,0),py(pier,0),pz(pier,0));' }
  }
}
```

In a solid template use `'$name'` for a whole numeric value. A mesh template makes parameters available as named numeric variables in its code. An instance supplies numeric overrides through `args` and can override a solid's transform.

The [bounded numeric mesh language](https://github.com/ai3d-dev/worldneverends/blob/main/MESH.md) can read named solids, including their ordered vertices and normals. Mesh programs cannot read other mesh programs. The worker accepts up to 64 mesh parts and 128 KiB of expanded program text per document. Per document the worker allows 12 million fuel units, 250,000 custom vertices, 320,000 custom triangles, 120,000 custom edges and 24 MiB of custom arrays. Solids have separate limits of 200,000 triangles and 16 MiB in total. Each native solid has a topology budget of 50,000 triangles and four million triangle pair candidates. A valid shape can exceed the budget. Solid boundaries are checked after transformation. Mesh programs may emit points, edges and open surfaces. V2 rejects triangles that collapse at Float32 precision. Thin twisted sweeps can require many triangles and exceed the accuracy budget.

## Editing

```js
import { createSession } from 'wne-engine'

const session = createSession()
try {
  await session.build(geometry)
  geometry.parts.pier.args.width = 0.4
  const { stats } = await session.build(geometry)
  console.log(stats.built) // pier and its dependent point
} finally {
  session.dispose()
}
```

Use one session per active document. Send the complete document for each edit. The worker retains the last successful geometry and reuses unaffected parts. Changing a solid also invalidates programs that read it. Changing the seed invalidates all mesh programs. Switching between native and Forms inputs starts a new set of cached parts. Returned buffers are independent of cached data. Mutating them, or transferring them to another worker, cannot change subsequent builds.

| Result | Meaning |
| --- | --- |
| `parts` | All named parts, including reused results. Positions and normals are Float32 triples. Indices are Uint32. UV, tangent, color, material, edge and custom attribute buffers depend on the source. A line or point program can have no triangle indices. |
| `graph` | Null for native geometry. A reviewed Forms scene can supply a graph. |
| `stats.built`, `stats.reused` | Names computed or reused on this call. |
| `stats.triangles`, `stats.bytes`, `stats.fuel` | Part geometry, buffer and program work totals including reused output. Scene graphs are excluded. Fuel measures bounded interpreter operations. |

Pass an `AbortSignal` through `{ signal }`. An abort rejects with the signal's reason. A new request during a build cancels that pending request with `AbortError`. Calling `dispose()` terminates the worker and cancels any pending build. A disposed session cannot restart.

`EngineError.code` is `input` for rejected data, `runtime` for a worker or engine failure, and `timeout` at the 12-second deadline. Rejected inputs preserve the previous cache. Cancellation, timeout and runtime errors terminate the worker. The next request starts fresh.

## WNE Forms v1

WNE Forms v1 is the geometry interface for new world recipes. In `world.json`, `"engine": "wne-forms-v1"` names that interface and `"version": 1` identifies the recipe format version. Keep the original engine identifier when replaying older recipes.

```js
import { buildForms } from 'wne-engine'

const [post] = await buildForms('units("mm")\npost = cyl(100, 600, segs=12)')
```

Use `buildForms(source, options?)` for Pipe text. To build recipe geometry, pass the exact `forms.pipe` text as `source` and the recipe's `programs` and `seed` as options. This one-shot API returns a parts array or, with `all: true`, `{ parts, graph }`. The session method `session.buildForms(source, options?)` returns `{ parts, graph, stats }`. Both accept `signal` and the optional `scene` and `sceneHash` pair for a reviewed assembly. For a published world, the [kit replay command](https://github.com/ai3d-dev/worldneverends#recover-a-published-revision) reads and verifies the exact Git revision.

Pipe source uses Z-up millimetres and degrees. Coordinates map to Y-up metres as `(x, z, −y) / 1000`. A v1 mesh program already operates in Y-up metres. Vertex order and hard-normal seams can affect programs that read individual vertices. Preserve the original text when replaying a published recipe.

## Hosting and pins

Serve JavaScript over HTTP(S) with a JavaScript MIME type. When bundling, confirm the worker at `workerURL` is on the page origin and matches the [release pin](engine.json). Allow module workers and embedded WebAssembly in the host's Content Security Policy. Where CSP applies, `worker-src 'self'` and `script-src 'self' 'wasm-unsafe-eval'` are the relevant allowances in the applicable page or worker policy. Rendering belongs to the host.

To integrate directly, create `new Worker(workerURL, { type: 'module' })`. Post `{ document }` for v2 or `{ source, programs, seed }` for v1. Add `session: true` to retain geometry for later calls. Issue one job at a time, handle the appropriate success shape or `{ code, error }`, and terminate the worker when done.

Pin the release and worker digest together. The Atlas independently verifies its worker and rehearses rollback against a pinned delivery snapshot. To create or publish a world, follow the [recipe kit](https://github.com/ai3d-dev/worldneverends#create-a-recipe).

[Active player identity](https://worldneverends.com/api/player)
