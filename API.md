# Browser API

## Building forms

```js
import { buildForms, EngineError, workerURL } from 'wne-engine'

const controller = new AbortController()
try {
  const result = await buildForms('units("mm")\npost = cyl(100, 600, segs=12)', {
    signal: controller.signal,
    all: true,
  })
  console.log(result.parts[0].position, result.parts[0].index)
} catch (error) {
  if (error instanceof EngineError && error.code === 'input') {
    console.error(error.message)
  } else {
    throw error
  }
}
```

| Option | Behavior |
| --- | --- |
| `signal` | Aborts the job using the signal's reason. |
| `programs` | Optional map of names to bounded numeric mesh programs. |
| `seed` | Numeric seed used by mesh programs. |
| `all` | Returns `{ parts, graph }` when true and the parts array otherwise. |
| `scene`, `sceneHash` | Optional paired inputs for the reviewed scene compatibility path. Arbitrary scene programs are rejected. |

Each call launches a fresh module worker. The wrapper terminates it after completion, cancellation, or the 12-second deadline. `EngineError.code` is `input` for a geometry rejection, `runtime` for a worker or engine failure, and `timeout` when the deadline expires. Use an AbortSignal to cancel superseded requests.

Each named part includes position and normal buffers as Float32 triples and triangle indices as Uint32. UV, tangent, color, material, edge and custom attribute buffers depend on the source. Zero triangle indices can represent a line or point program. Positions use metres with Y up. Source forms use millimetres with Z up, mapped to `(x, z, −y) / 1000`. Programs can observe vertex order and hard-normal seams.

## Hosting

Serve the JavaScript files over HTTP(S) with a JavaScript MIME type. When using Vite or another bundler, confirm the deployed worker at `workerURL` is on the page origin and its bytes match [the release pin](engine.json). Allow module workers and embedded WebAssembly in the host's Content Security Policy. Where CSP applies, `worker-src 'self'` and `script-src 'self' 'wasm-unsafe-eval'` are the relevant allowances in the applicable page or worker policy. Actual rendering and any WebGL or WebGPU requirements belong to the host.

To integrate the worker directly, create `new Worker(workerURL, { type: 'module' })`, post `{ source, programs, seed }` and handle `{ parts, graph }` or `{ code, error }`. Process one job per worker and terminate it when done.

## Compatibility

`wne-forms-v1` identifies the recipe grammar. `1.0.2` and the SHA-256 identify this runtime release. For reproducible geometry, pin the package version and worker digest. The public Atlas independently verifies the worker used for publication and rehearses rollback against a pinned delivery snapshot.

Version 1.0.2 refines twisted sweeps, rejects crossing lofts and Boolean boundaries that fail at player precision, and preserves indexed edit behavior across exact inverse translations or single-axis rotations. Thin twisted profiles use more triangles and can hit the accuracy budget. Indexed programs that read twisted sweeps can require adjustment across versions. The worker emits geometry buffers. World placement, rendering, and publishing have separate budgets and policies.

[Forms grammar and examples](https://github.com/ai3d-dev/worldneverends#create-a-recipe) · [Numeric mesh programs](https://github.com/ai3d-dev/worldneverends/blob/main/MESH.md) · [Deployment identity](https://worldneverends.com/api/player)
