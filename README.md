# WNE Engine 2

WNE Engine builds 3D geometry in your browser. **Spiffy** is the text format for world recipes. A **recipe** tells the World Never Ends player what to build and where to put it. When you open a world, the engine turns the geometry instructions into meshes. The player arranges the meshes and renders the scene.

The SDK accepts native v2 geometry documents and provides the [WNE Forms v1 interface](API.md#wne-forms-v1) for recipe geometry. An editing session rebuilds the parts affected by a change and reuses the rest. The package includes the WebAssembly polygon kernel and TypeScript declarations. It has no runtime dependencies.

[Try the lamp editor](examples/) · [Browser API](API.md) · [Atlas recipe kit](https://github.com/ai3d-dev/worldneverends)

## Install

Download `wne-engine-2.0.1.tgz` and `SHA256SUMS` from the [GitHub release](https://github.com/yosun/wne-engine/releases/tag/v2.0.1). In the download folder, verify the archive and install it into a browser project.

```sh
shasum -a 256 -c SHA256SUMS --ignore-missing
npm install ./wne-engine-2.0.1.tgz
```

Without a bundler, unpack the archive, serve its `package/` folder over HTTP(S) and import `./package/browser.js` from your page. Serve the worker from the same origin. Keep its path relative to the entry point.

Use the worker pin for the SDK version you install. The Atlas player manifest lists its active and retained workers. [SDK release pin](https://github.com/yosun/wne-engine/blob/v2.0.1/engine.json) · [Atlas player manifest](https://worldneverends.com/api/player) · [Distribution notice](NOTICE.md)

## Build and edit

This native v2 document creates two pillars from one template. Change the height of the east pillar and the worker reuses the west pillar.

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

For a single native build, import `build` and call `await build(geometry)`. Each result includes the complete set of typed mesh buffers for your renderer. For an Atlas recipe, [use `buildForms`](API.md#wne-forms-v1) with its geometry sources. The recipe kit documents publication and replay of complete worlds.

## Benchmarks

- **Geometry updates.** WNE Engine 2.0.0 returned geometry 4.31× as fast in Chromium and 5.00× as fast in WebKit for three edits in a warm session compared with clean v2 builds on one Apple M3 Max. The speed ratios are geometric means and the timer stopped when the worker returned the mesh buffers. [Engine measurements and replay](benchmarks/v2/)
- **Recipe size.** The Cathedral of Living Trees recipe measured 3,744 bytes after Brotli compression, 99.3% smaller than the 570,916-byte optimized static GLB. This comparison measures compressed scene data. [Atlas results and method](https://worldneverends.com/technology#benchmarks)

[Historical 1.0.2 worker measurements](benchmarks/)

## Verify

Run the package and browser checks in a clean checkout with Node.js 24.

```sh
npm ci
npx playwright install chromium webkit
npm test
```

The tests serve the shipped worker on loopback in Chromium and WebKit. They check dependency invalidation, cached buffer isolation, clean rebuild equivalence, cancellation, recovery, analytic sweep volumes, topology rejection, closed-tube dimensions and translated profile precision.
