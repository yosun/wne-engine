# WNE Engine 2

Build indexed geometry in a browser worker from a data-only document. Model in Y-up metres, reuse parameterized parts and rebuild just the geometry affected by an edit. Mesh programs can generate an entire model on their own. The package includes the World Never Ends WebAssembly polygon kernel, TypeScript declarations and a compatibility API for WNE Forms v1. It has no runtime dependencies.

[Run the interactive example](https://github.com/yosun/wne-engine/tree/v2.0.1/examples) · [See the 2.0.0 geometry benchmarks](https://github.com/yosun/wne-engine/tree/v2.0.0/benchmarks/v2)

Version 2.0.1 corrects pinching along the closing span of nonplanar tubes. It improves winding checks for small profiles far from the origin and validates loft boundaries after applying their transforms.

## Install

Download `wne-engine-2.0.1.tgz` and `SHA256SUMS` from the [GitHub release](https://github.com/yosun/wne-engine/releases/tag/v2.0.1). In the download folder, verify the archive and install it into a browser project.

```sh
shasum -a 256 -c SHA256SUMS --ignore-missing
npm install ./wne-engine-2.0.1.tgz
```

Without a bundler, unpack the archive, serve its `package/` folder over HTTP(S) and import `./package/browser.js` from your page. Serve the worker from the same origin. Keep its path relative to the entry point.

## Build and edit

```js
import { createSession } from 'wne-engine'

const geometry = {
  version: 2,
  components: {
    pillar: { params: { height: 2 }, part: { type: 'box', size: [0.2, '$height', 0.2] } }
  },
  parts: {
    west: { use: 'pillar', move: [-1, 1, 0] },
    east: { use: 'pillar', args: { height: 3 }, move: [1, 1.5, 0] }
  }
}

const session = createSession()
try {
  const initial = await session.build(geometry)
  console.log(initial.stats.triangles) // 24
  geometry.parts.east.args.height = 4
  geometry.parts.east.move[1] = 2
  const edited = await session.build(geometry)
  console.log(edited.stats.built, edited.stats.reused) // ['east'], ['west']
} finally {
  session.dispose()
}
```

For one build, call `await build(geometry)`. Each result includes the complete set of typed mesh buffers for your renderer. Existing `buildForms(source, options)` calls keep their previous return shape and coordinate system. A v2 geometry document is a browser SDK input. Published Atlas worlds retain their own recipe format.

[API, component examples and integration](API.md) · [Worker pin and SHA-256](https://github.com/yosun/wne-engine/blob/v2.0.1/engine.json) · [Recipe kit](https://github.com/ai3d-dev/worldneverends) · [Distribution notice](NOTICE.md)

## Verify

Run the package and browser checks in a clean checkout with Node.js 24.

```sh
npm ci
npx playwright install chromium webkit
npm test
```

The tests serve the shipped worker on loopback in Chromium and WebKit. They check dependency invalidation, cached buffer isolation, clean rebuild equivalence, cancellation, recovery, analytic sweep volumes, topology rejection, closed-tube dimensions and translated profile precision.

The [historical benchmark](https://github.com/yosun/wne-engine/tree/88ee54e020a4589de21c183cde6858e3dfb72b7c/benchmarks) measured the 1.0.2 worker rebuilding base shape libraries. Its timings exclude custom mesh programs, incremental edits and rendering.
