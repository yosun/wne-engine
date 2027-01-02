# WNE Engine 2

[![Latest SDK release](https://img.shields.io/github/v/release/yosun/wne-engine?label=SDK)](https://github.com/yosun/wne-engine/releases/latest)
[![Check package](https://github.com/yosun/wne-engine/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/yosun/wne-engine/actions/workflows/check.yml)
[![Tested in Chromium and WebKit](https://img.shields.io/badge/tested-Chromium%20%2B%20WebKit-245541)](#verify)

**Build 3D worlds from editable text in the browser.** The `wne-engine` SDK turns geometry instructions into meshes in a WebAssembly-powered worker. The [World Never Ends](https://worldneverends.com/) player places those meshes, lights the scene and runs the world’s scripts.

**[Watch the Ferry Building fireworks](https://worldneverends.com/san-francisco/fireworks?v=2)** · [Browser API](API.md) · [Technology](https://worldneverends.com/technology#engine) · [Developer portal](https://dev.worldneverends.com/) · [Explore the Atlas](https://worldneverends.com/atlas)

[![Green and gold fireworks above the Ferry Building and downtown San Francisco, reflected in the bay. Open the live v2 show.](examples/ferry-building/skyline.jpg)](https://worldneverends.com/san-francisco/fireworks?v=2)

**San Francisco Ferry Building · Fireworks v2** — The waterfront recipe uses 16 mesh programs and 20,426 placements. One program builds all four clock faces. Another supplies the 51 date palms along the Embarcadero. Open any view below to explore the same world.

<a href="https://worldneverends.com/san-francisco/fireworks?v=2#Crown"><img width="32%" src="examples/ferry-building/lantern.jpg" alt="See the show from above the Ferry Building"></a>
<a href="https://worldneverends.com/san-francisco/fireworks?v=2#Side"><img width="32%" src="examples/ferry-building/clock.jpg" alt="Inspect the illuminated clock faces"></a>
<a href="https://worldneverends.com/san-francisco/fireworks?v=2#Garden"><img width="32%" src="examples/ferry-building/palms.jpg" alt="Explore the palm canopy beside the arcade"></a>

Choose **Direct show → Script** to inspect the [firework commands](https://github.com/ai3d-dev/worldneverends/blob/main/SCRIPTS.md#launch-fireworks) behind the 42 launches. Move a cue on the timeline, then switch from **Skyline** to **Clock tower** to watch it from the other side.

The player renders the scene with WebGL 2. On supported hardware, WebGPU computes the wind that moves the palms and flags. The CPU handles wind on other devices.

## Benchmarks

| What changed | Measured result | Comparison |
| --- | --- | --- |
| [Geometry update time](benchmarks/v2/) | **4.31×** as fast in Chromium and **5.00×** in WebKit | A warm WNE Engine 2.0.0 session versus a clean v2 rebuild. Geometric means across three edits that changed geometry on one Apple M3 Max. Timing ends when the worker returns the mesh buffers. |
| [Scene file size](https://github.com/ai3d-dev/worldneverends/blob/main/docs/benchmarks.md) | **90.2%** median reduction | Recipes were smaller than optimized static GLBs in **79 of 80** worlds in the December 26, 2026 Atlas snapshot. Both formats used Brotli compression. The comparison excludes the shared player and engine. |

[The Cathedral of Living Trees](https://worldneverends.com/go/-2,2?rev=48a96afe747df7c1a00c5b30314b37591a6c5d6e) had the largest reduction, **99.3%** (3,744 bytes versus 570,916). [Compare the worlds](https://worldneverends.com/technology#benchmarks) · [Historical worker measurements](benchmarks/)

## From text to a scene

```mermaid
flowchart LR
  A[Native v2 document] -->|build| W["WNE Engine · WebAssembly worker"]
  B[Recipe geometry] -->|buildForms| W
  W --> M[Typed mesh buffers] --> R[Your renderer]
```

- **Building your own model?** Use a [native v2 document](API.md#geometry-document) to define solids, reusable components and mesh programs. Your renderer supplies materials, lighting and the camera.
- **Working with a world recipe?** The [WNE Recipe Format](https://github.com/ai3d-dev/worldneverends) describes the full world. Pass its Pipe text, programs and seed to the WNE Forms v1 interface [`buildForms`](API.md#wne-forms-v1) for geometry. To embed a complete published world with the World Never Ends player, use the [player quickstart](https://dev.worldneverends.com/#quickstart).

## Install

The browser SDK includes the WebAssembly polygon kernel and TypeScript declarations. It has **no runtime dependencies**. Three.js is a dependency of the lamp example only.

Download [`wne-engine-2.0.1.tgz`](https://github.com/yosun/wne-engine/releases/download/v2.0.1/wne-engine-2.0.1.tgz) and [`SHA256SUMS`](https://github.com/yosun/wne-engine/releases/download/v2.0.1/SHA256SUMS) into your browser project. From that directory, verify the archive and install it.

```sh
shasum -a 256 -c SHA256SUMS --ignore-missing && npm install ./wne-engine-2.0.1.tgz
```

**Without a bundler**, unpack the archive next to your HTML file. Serve the directory over HTTP(S) and replace `'wne-engine'` in the example with `'./package/browser.js'`. Keep `package/dist/` intact and serve the worker from the same origin. [Hosting and content security policy](API.md#hosting-and-pins)

**Worker versions.** Use the worker bundled with your SDK. The [v2.0.1 manifest](https://github.com/yosun/wne-engine/blob/v2.0.1/engine.json) pins `worker-DY20AhE2.js` by SHA-256. The Atlas player updates independently and lists this build among its [retained workers](https://worldneverends.com/api/player).

**License.** WNE Engine is proprietary. This release grants no open-source license. Contact the owner about redistribution rights. [Distribution notice](NOTICE.md)

## Build and edit

[Try the lamp editor](https://yosun.github.io/wne-engine/examples/) to see how a session handles an edit. Raise the lamp from 48 to 49 cm. The worker rebuilds the stem and reuses the other 14 parts. [See the model](examples/lamp.js) · [Run locally](examples/)

Run this code in a browser module. It creates two pillars from one template, then raises the east pillar from three to four metres. The worker reuses the west pillar.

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

For a single build, import `build` and call `await build(geometry)`. Both APIs return a complete set of mesh buffers, including the parts a session reused.

## Verify

Run the package and browser checks in a clean checkout with Node.js 24.

```sh
npm ci
npx playwright install chromium webkit
npm test
```

The tests serve the shipped worker on loopback in Chromium and WebKit. They check dependency invalidation, cached buffer isolation, clean rebuild equivalence, cancellation, recovery, analytic sweep volumes, topology rejection, closed-tube dimensions and translated profile precision.
