# WNE Engine

WNE Engine builds indexed meshes from the WNE Forms recipe language in a browser worker. The package includes the same worker and embedded WebAssembly kernel used by [World Never Ends](https://worldneverends.com). It runs with zero runtime dependencies.

The benchmark report compares geometry download size, Atlas coverage, warm build time, and fidelity against the tested reference pipelines. [Read the benchmark report](benchmarks/README.md)

## Install

Download `wne-engine-1.0.2.tgz` and `SHA256SUMS` from the [GitHub release](https://github.com/yosun/wne-engine/releases/tag/v1.0.2). Use `shasum -a 256 -c SHA256SUMS --ignore-missing` from the download folder to verify the archive, then install it in a browser project.

```sh
npm install ./wne-engine-1.0.2.tgz
```

```js
import { buildForms } from 'wne-engine'

const [post] = await buildForms('units("mm")\npost = box(100, 100, 600)')
console.log(post.name, post.position.length / 3, post.index.length / 3)
```

For a browser without a bundler, unpack the archive, serve its `package/` folder over HTTP(S), and import `./package/browser.js` from your page. Serve the worker from the same origin and keep its `dist/` path relative to the entry point. Vite emits the file as an asset. The resulting mesh buffers are ready for a renderer of your choice.

## Verify

On a clean checkout with Node.js 24, run the package and browser checks.

```sh
npm ci
npx playwright install chromium webkit
npm test
```

The browser checks serve the package from loopback and exercise the shipped worker in Chromium and WebKit. They verify mesh buffers, analytic sweep volumes, topology rejection, cancellation, and the ability to build again after invalid input.

[API and integration details](API.md) · [Worker pin and SHA-256](engine.json) · [Recipe kit](https://github.com/ai3d-dev/worldneverends) · [Distribution notice](NOTICE.md)
