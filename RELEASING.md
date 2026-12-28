# Releasing the browser package

Pick a deployed engine release and read the worker path and SHA-256 from the [player manifest](https://worldneverends.com/api/player). Compare the downloaded bytes with the reviewed application build. Record the public kit's independent worker pin for the compatibility run. Copy the selected worker into `dist/` byte for byte. Update `engine.json`, `package.json`, the lockfile, the browser entry point, and the version in the installation instructions. Preserve old Git tags and their assets.

From a clean checkout, verify the release and create the upload files in a fresh directory.

```sh
npm ci
npx playwright install chromium webkit
npm test
release_dir="$(mktemp -d)"
npm pack --ignore-scripts --pack-destination "$release_dir"
worker_file="$(node -p "require('./engine.json').worker.file")"
cp "$worker_file" "$release_dir/"
(
  cd "$release_dir"
  shasum -a 256 ./*.tgz ./worker-*.js | sed 's#  \./#  #' > SHA256SUMS
  shasum -a 256 -c SHA256SUMS
)
```

Install the tarball in a clean browser project. Exercise a native document, a session edit with an unchanged sibling and a legacy Forms build. Verify that the emitted worker's SHA-256 still matches the release pin. Push the reviewed commit to GitHub and wait for the package check. Tag that commit with its `vMAJOR.MINOR.PATCH` version. Upload the tarball, the standalone worker file, and `SHA256SUMS` as GitHub Release assets. Download the public assets and verify the sums again.

For compatibility testing across existing Atlas revisions, use the application release procedure with the current public recipe kit. A replacement asset gets a new filename and release. The production app rollout and rollback remain separate from GitHub package releases.
