# WNE 2.0.0 browser geometry measurements

20 December 2026 · Generation 59 · Chromium 160.0.8195.19 and WebKit 27.2

This report times geometry construction and edits with the WNE 1.0.2 and 2.0.0 browser workers, using existing Atlas WNE Forms v1 geometry. The replay uses the exact worker files for these releases. The Atlas recipe-size benchmark measures the compressed byte count of recipes and optimized static GLBs. [Atlas results and method](https://worldneverends.com/technology#benchmarks)

**The strongest measured benefit was incremental editing.** In the three variants changing geometry, the v2 session worker returned complete results 4.31× as fast in Chromium and 5.00× as fast in WebKit as a clean v2 rebuild. Each changed two programs. Across all eight edits the worker reused 122 of 128 program outputs. The five variants with unchanged geometry are counted separately.

| Test | Browser | Baseline median | v2 median | Geometric mean speed ratio | Faster cases |
| --- | --- | ---: | ---: | ---: | ---: |
| Fresh v1.0.2 → fresh v2 | Chromium | 146.4 ms | 120.55 ms | 1.176× | 26 / 26 |
| Fresh v1.0.2 → fresh v2 | WebKit | 126 ms | 117.5 ms | 1.044× | 20 / 26 |
| Fresh v2 → session, two changed programs | Chromium | 181.8 ms | 58.1 ms | 4.31× | 3 / 3 |
| Fresh v2 → session, two changed programs | WebKit | 170 ms | 46 ms | 5.00× | 3 / 3 |
| Fresh v2 → session, unchanged geometry | Chromium | 136.3 ms | 2 ms | — | 5 / 5 |
| Fresh v2 → session, unchanged geometry | WebKit | 115 ms | 1 ms | — | 5 / 5 |

Baseline and v2 values are medians of case medians. The speed column is the geometric mean of individual paired ratios. Near the 1 ms clock resolution, ratios can be misleading. Results are indicative of this one machine and workload. Three WebKit default-world medians tied and three regressed by 1, 2 and 6 ms. Median paired savings across all defaults were 21.3 ms and 5 ms in Chromium and WebKit respectively.

Both workers matched complete geometry and metadata digests on **26 / 26 defaults**, including 375 numeric programs. The incremental path matched **8 / 8** fresh v2 variants in both browsers, including when the caller modified a previous buffer. All case digests also matched across the two browsers.

With 10 ms interval probes during fresh v2 builds, p95 gaps were 11.1 ms Chromium and 13 ms WebKit. The respective maxima were 19.8 ms and 15 ms. These checks exclude the rest of the player. The worker grew from 26,438 to 30,518 bytes after gzip with Node 24.4.1 defaults, an increase of 4,080 bytes. The [summary](worker-summary.json) includes exact worker digests.

## Variant medians

| World | Variant | Programs rebuilt | Chromium full → session, ms | WebKit full → session, ms |
| --- | --- | ---: | ---: | ---: |
| 1,0 | restored | 2 | 126.3 → 16.1 | 126 → 15 |
| -1,0 | sunset | 0 | 136.3 → 1.9 | 115 → 1 |
| 1,3 | Daylight | 2 | 181.8 → 58.1 | 170 → 46 |
| 0,-1 | illumination | 0 | 132 → 2 | 115 → 2 |
| -1,1 | twilight | 0 | 175.7 → 1.8 | 167 → 1 |
| -1,-1 | vespre | 0 | 194.4 → 3.4 | 177 → 1 |
| -1,2 | illumination | 0 | 75.5 → 2.3 | 73 → 2 |
| 0,3 | Daylight | 2 | 204.2 → 62.4 | 201 → 50 |

## Measurement

One Apple M3 Max, Node 24.4.1, Playwright Chromium and WebKit. Loopback server with warm assets. One discarded round and three measured rounds per case. Worker and world order alternated. Elapsed time starts before constructing a fresh module worker or posting to a live session. It stops when the main thread receives the full output, including buffers. The timer excludes digesting, recipe setup, scene assembly, network delivery from a remote origin, GPU upload, and rendering. This measures existing published geometry with the v2 implementation. The new v2 authoring syntax is a separate test surface.

For each of 26 generation 59 default worlds the test submitted all forms, numeric mesh programs and the seed to both workers. For each of the eight current variants it compared a clean, one-shot v2 rebuild to a v2 session primed with the default state. The session comparison excludes the initial build, whose timings remain in the raw data as `prime`. It measures steady editing with a warm session against starting from scratch. Each measurement used a new session with a fresh initial build, avoiding repeated hits for an already edited state.

Before checking each edit, the harness overwrote a received base position buffer with NaNs. Subsequent results isolate the cached geometry from this client mutation. Every result includes an exact digest of typed buffer bytes and their kinds, sizes, keys, part order and metadata, including material and fuel. The session's own statistics are checked separately. The harness fails if a digest differs between a fresh build and a corresponding session build, or between timed repetitions. The summary script also checks both browsers against one another.

A 10 ms main-thread interval ran during each worker job. This simple responsiveness check records gaps between delivered ticks and from start to first tick. It excludes intervals ending after worker completion. Very fast calls often produce no ticks. These samples do not establish input latency, sustained frame rates or mobile performance. Other local work could influence these short runs.

### Reproduction

From the engine repository root, use Node 24 and a full clone of the [public recipe kit](https://github.com/ai3d-dev/worldneverends). The harness reads public data pinned to [generation 59](https://github.com/ai3d-dev/worldneverends/blob/ccfc46d4ca1fa7f90485fc7b5f8726fb849f54ff/published/index.json). It checks source, manifest and worker hashes. No private checkout, credentials, live site or creator data are required.

```sh
npm ci
npx playwright install chromium webkit
node benchmarks/v2/summarize-workers.mjs
git clone https://github.com/ai3d-dev/worldneverends.git ../atlas-bench
node benchmarks/v2/browser-pair.mjs ../atlas-bench ../worker-run
node benchmarks/v2/summarize-workers.mjs ../worker-run
```

The first summary checks the recorded [Chromium](worker-chromium.json) and [WebKit](worker-webkit.json) samples. The replay writes fresh samples to a new directory. The final summary uses that directory. Each result includes the startup cost for a fresh worker or the message cost for a retained worker. Different hardware, system activity and browser builds can change the timings.
