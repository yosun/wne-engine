# WNE Engine benchmark report

**December 19, 2026 · WNE Engine 1.0.2 · World Never Ends Atlas generation 59**

For delivering the existing Atlas in a browser, WNE Engine combines complete recipe coverage with a substantially smaller geometry payload. Its entire worker is **26.7× smaller after gzip** than the previous Sculta WASM file alone. WNE rebuilt **8 of 8** unchanged Atlas libraries, where Bob v0.1.3 rebuilt **3 of 8**. The original WNE migration was also faster on all eight libraries in a paired warm benchmark against the previous Sculta pipeline. [Measured data](results.json)

## 1. Geometry download

| Geometry asset | Raw bytes | Gzip bytes |
| --- | ---: | ---: |
| WNE Engine 1.0.2 browser worker with embedded WebAssembly | 63,425 | 26,438 |
| Sculta 0.4.7 WebAssembly module | 1,702,671 | 705,365 |
| Reduction | **96.27%** | **96.25%** |

Sizes come from exact files, compressed with the same Node 24.4.1 zlib defaults. The Sculta module matched both the pinned npm package and the prior player’s build. The Sculta row excludes its JavaScript loader and worker. These figures quantify geometry delivery. The study did not measure the overall page-load improvement from this reduction. [WNE worker pin](../engine.json) · [Sculta 0.4.7 package](https://registry.npmjs.org/sculta-3d/-/sculta-3d-0.4.7.tgz)

## 2. Existing Atlas coverage

| Unchanged input | WNE Engine | Sculta 0.4.7 reference | Bob v0.1.3 |
| --- | ---: | ---: | ---: |
| Distinct named declarations | **164 / 164** | 164 / 164 | 142 / 164 |
| Complete Pipe libraries | **8 / 8** | 8 / 8 | 3 / 8 |
| Default worlds with every declared form available | **26 / 26** | 26 / 26 | 21 / 26 |

Nineteen default worlds share one 14-shape library. Counting libraries separately prevents that popular library from dominating the result. The corpus was used during development and captures compatibility with known Atlas content. [Pinned Atlas index](https://github.com/ai3d-dev/worldneverends/blob/ccfc46d4ca1fa7f90485fc7b5f8726fb849f54ff/published/index.json)

Bob’s 22 declaration failures first appeared at lofts (12), Bézier tubes (4), sheets (3), and vertex colors (3). Targeted source edits increased its coverage to 146 declarations and 22 default worlds. The repaired mixed viewer assembled all 26 defaults and eight current variants with fallback geometry. It also needed original Sculta inputs to recover exact output from all 503 numeric mesh program invocations in the mixed test. The hybrid used prebuilt Bob buffers in the browser. [Measured data](results.json) · [Tested Bob release](https://github.com/bndrwe/bob/releases/tag/v0.1.3)

Bob passed 32 standalone prop exports and 96 analytic checks in the separate native-tool study. Blender 4.1.1 also exported all 32 translated props and supplied editable scenes for the authoring comparison. The study did not run WNE, Bob, and Blender on an equivalent execution and export path. A browser speed ranking against Bob or Blender would require that comparison.

## 3. Warm shape-build timing against Sculta

Sculta took **3.40× as long as the original WNE build** by geometric mean across eight libraries. The range was **2.13× to 9.48×** on individual library medians.

| Declarations per library | Default worlds sharing it | WNE prototype median (ms) | Sculta pipeline median (ms) | Sculta time ÷ WNE time |
| ---: | ---: | ---: | ---: | ---: |
| 3 | 1 | 0.41 | 3.91 | 9.48× |
| 8 | 1 | 1.40 | 5.20 | 3.71× |
| 14 | 19 | 1.67 | 8.50 | 5.08× |
| 18 | 1 | 6.72 | 16.79 | 2.50× |
| 20 | 1 | 3.45 | 10.97 | 3.18× |
| 22 | 1 | 8.17 | 22.44 | 2.75× |
| 44 | 1 | 16.98 | 36.82 | 2.17× |
| 96 | 1 | 20.25 | 43.22 | 2.13× |

On the same Apple Silicon host in Node 24.4.1, both paths took identical Pipe text and returned typed mesh buffers. WNE generated these directly. The prior Sculta pipeline compiled to an intermediate GLB in memory and decoded its arrays. The timer includes validation and geometry work through buffer creation and excludes file I/O, mesh programs, worker startup and rendering. Order alternated by round. Three warm-up rounds were followed by 11 measurements per library. The geometric mean weights each library equally. These values describe the original migration prototype. [Per-library samples](results.json)

## 4. Fidelity and geometry checks

- **Original migration against Sculta.** All 164 distinct definitions matched vertex and triangle counts, welded position counts, and the geometric tolerances used in the differential check. Seven raw form buffers were byte-identical. All 718 derived numeric mesh outputs matched their Sculta reference exactly across 49 states, including repeated program evaluations. At matched poses and times in software Chromium, the worst of 16 paired frames had **0.0261%** of pixels with any channel changing by at least 10 out of 255. The largest individual channel difference was 100. [Measured data](results.json)
- **Shipped WNE 1.0.2 against 1.0.1.** Chromium and WebKit each reproduced all **49** expected outputs across 36 revisions and 13 variant cases. Those cases yielded 32 distinct geometry outputs. All **16/16** matched Chromium frame files were byte-identical, including 11 published-world views and five synthetic views. The staged rollback rebuilt all 49 states. [Measured data](results.json)
- **Sweep accuracy in production.** Both browsers agreed on all ten test volumes. A 600 mm full twist of a 100 × 10 mm strip went from **1,078.205 cm³ to 599.975 cm³**, against 600 cm³ expected. The 100 × 2 mm strip went from **614.841 cm³ to 119.9998 cm³**, against 120 cm³ expected. The revised meshes use 6,388 and 31,524 triangles respectively, up from 100 each. The worst relative volume error across the ten straight test sweeps was 0.298% rounded up. [Measured data](results.json) · [Browser regression cases](../test/browser.mjs)

The rendered frames verify the sampled poses. Device startup, frame rates, peak memory, and physical phone performance remain outside the comparison. The sweep tests also use straight paths and known section dimensions. Complex curved paths can require separate topology and accuracy checks.

## 5. Reproduce the public checks

Use a checkout of this report with Node 24.4.1. The helper verifies worker bytes and digests and recomputes the headline ratios from the recorded samples. Pass the Sculta WASM path to verify that both asset measurements reproduce locally.

```sh
npm ci
npx playwright install chromium webkit
npm test
node benchmarks/check.mjs

scratch="$(mktemp -d)"
npm pack sculta-3d@0.4.7 --ignore-scripts --pack-destination "$scratch"
tar -xOf "$scratch/sculta-3d-0.4.7.tgz" package/wasm/sculta.wasm > "$scratch/sculta.wasm"
node benchmarks/check.mjs "$scratch/sculta.wasm"
```

The compatibility and performance tables summarize archived measurements. The browser package suite reruns geometry and topology probes on the pinned worker. The public kit and delivery index provide the original recipes and variants for expanded replay. [Public kit](https://github.com/ai3d-dev/worldneverends) · [Delivery index](https://github.com/ai3d-dev/worldneverends/blob/ccfc46d4ca1fa7f90485fc7b5f8726fb849f54ff/published/index.json) · [Package CI](https://github.com/yosun/wne-engine/actions)
