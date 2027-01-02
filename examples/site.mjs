// Keep the same relative imports as the local example. Only publish files it uses.
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const { worker } = JSON.parse(await readFile('engine.json'))
const three = 'examples/node_modules/three'
await mkdir('_site')
for (const file of [
  'browser.js', worker.file, 'NOTICE.md', 'examples/index.html', 'examples/lamp.js',
  three + '/LICENSE', three + '/build/three.core.js', three + '/build/three.module.js',
  three + '/examples/jsm/controls/OrbitControls.js',
  three + '/examples/jsm/environments/RoomEnvironment.js'
]) {
  const target = join('_site', file)
  await mkdir(dirname(target), { recursive: true })
  await copyFile(file, target)
}
await writeFile('_site/index.html', `<!doctype html>
<html lang="en"><meta charset="utf-8"><title>Fold 01 · WNE Engine 2</title>
<meta http-equiv="refresh" content="0;url=./examples/">
<a href="./examples/">Open the WNE Engine lamp editor</a></html>
`)
