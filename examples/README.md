# Fold 01

Adjust a table lamp from 38 to 60 cm. Orbit the model to inspect the pleats, toggle its warm light, or reset the camera. The height slider accepts arrow keys.

## Run locally

Use a scratch checkout of the repository. The example uses Three.js for rendering and the browser SDK in the parent directory for geometry. From the repository root run the following commands.

```sh
npm install --ignore-scripts --prefix examples --no-save --package-lock=false three@0.187.0
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the local example](http://127.0.0.1:8000/examples/) in a WebGL 2 browser. Once Three.js is installed, the page only requests local files. The example and renderer stay outside the engine package.

## What changes

[The model](lamp.js) uses WNE Engine 2 components for the cylindrical fittings and rims, revolved profiles for the enamel base and lid, and a mesh program for the 72 pleats. All dimensions are in metres. The browser worker builds 15 named parts on first load.

Each new height changes one part, the brass stem. The session reuses the other 14 parts. The renderer moves the rigid shade assembly and lamp light together, replaces only the changed geometry and redraws on demand. The counters show the worker’s most recent build, independent of camera and light adjustments.

The ground shadow and light pool are soft procedural gradients. They illustrate grounding without an extra shadow pass. They do not simulate light transport through paper.
