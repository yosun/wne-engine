# Fold 01

[Open the live editor](https://yosun.github.io/wne-engine/examples/) in a WebGL 2 browser. Adjust a table lamp from 38 to 60 cm. The WNE Engine worker rebuilds the stem and Three.js redraws the lamp. Use the height slider or arrow keys to watch the build and reuse counters. Orbit to inspect the pleats or toggle the light.

[![Fold 01 at 49 cm with one part rebuilt and 14 reused.](fold-01.jpg)](https://yosun.github.io/wne-engine/examples/)

## Run locally

Use a scratch checkout with Node.js, npm and Python 3. From the repository root run the following commands.

```sh
npm ci --ignore-scripts --prefix examples
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the local example](http://127.0.0.1:8000/examples/) in a WebGL 2 browser. Once Three.js is installed, the page only requests local files. The example and renderer stay outside the engine package.

## What changes

[The model](lamp.js) uses WNE Engine 2 components for the cylindrical fittings and rims, revolved profiles for the enamel base and lid, and a mesh program for the 72 pleats. All dimensions are in metres. The browser worker builds 15 named parts on first load.

Each new height changes one part, the brass stem. The session reuses the other 14 parts. The renderer moves the rigid shade assembly and lamp light together, replaces only the changed geometry and redraws on demand. The counters show the worker’s most recent build, independent of camera and light adjustments.

The renderer uses soft procedural gradients for the ground shadow and light pool.

[Native geometry documents and editing sessions](../API.md) · [Engine benchmarks](../benchmarks/v2/)

## Hosting

After the browser checks pass on main, GitHub Actions publishes this example to GitHub Pages. To check the same build locally, start with a fresh checkout, install the root and example dependencies and Playwright Chromium, then run `node examples/site.mjs && node test/lamp.mjs`. The build expects a new `_site/` directory so a previous build cannot leave extra files in the upload.
