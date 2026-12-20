import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createSession } from '../browser.js'

const $ = id => document.getElementById(id)
const canvas = document.querySelector('canvas')
const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.12
const scene = new T.Scene()
const room = new RoomEnvironment()
const pmrem = new T.PMREMGenerator(renderer)
scene.environment = pmrem.fromScene(room, 0.02).texture
scene.environmentIntensity = 0.68
room.dispose()
pmrem.dispose()

const camera = new T.PerspectiveCamera(32, 1, 0.01, 6)
const orbit = new OrbitControls(camera, canvas)
orbit.enablePan = false
orbit.maxPolarAngle = Math.PI / 2 - 0.015
orbit.minDistance = 0.54
orbit.maxDistance = 1.9
orbit.target.set(0, 0.255, 0)
camera.position.set(0.57, 0.59, 1.12)
orbit.update()
orbit.saveState()
$('reset').onclick = () => orbit.reset()
const draw = () => renderer.render(scene, camera)
orbit.addEventListener('change', draw)
function frame() {
  const { clientWidth: w, clientHeight: h } = canvas
  camera.aspect = w / h
  // Keep the finial below the header over the whole extension range.
  const extension = Math.max(0, (Number(displayed || 48) - 48) / 12)
  camera.fov = Math.max((h < 550 ? 34 : 32) + extension * 5, 27 / camera.aspect)
  camera.setViewOffset(w, h, 0, -h * extension * .045, w, h)
  camera.updateProjectionMatrix()
  draw()
}
new ResizeObserver(() => {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
  frame()
}).observe(canvas)

const metal = (color, metalness, roughness) => new T.MeshStandardMaterial({ color, metalness, roughness })
const enamel = metal(0x123d37, .3, .23)
const brass = metal(0xc28a43, .85, .32)
const felt = metal(0x201f1b, .15, .76)
const paper = new T.MeshStandardMaterial({
  color: 0xe5ba84, vertexColors: true, side: T.DoubleSide,
  roughness: .92, emissive: 0xffdfa0
})
const key = new T.DirectionalLight(0xfff7eb, 1.72)
key.position.set(-1, 1.2, 1)
const bulb = new T.PointLight(0xffbb6a, .15, .85, 2)
scene.add(key, bulb)

// A small, procedurally painted pool and contact shadow keep this example
// usable without a second render pass or external texture requests.
function patch(color, radius, alpha, y) {
  const surface = document.createElement('canvas')
  surface.width = surface.height = 256
  const ctx = surface.getContext('2d')
  const gradient = ctx.createRadialGradient(128,128,0,128,128,128)
  for (const [x,a] of alpha) gradient.addColorStop(x, 'rgba(255,255,255,'+a+')')
  ctx.fillStyle = gradient
  ctx.fillRect(0,0,256,256)
  const mat = new T.MeshBasicMaterial({ map: new T.CanvasTexture(surface), color,
    transparent: true, depthWrite: false, toneMapped: false })
  const mesh = new T.Mesh(new T.PlaneGeometry(radius*2,radius*2), mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = y
  mesh.renderOrder = Math.round(y*10000)
  scene.add(mesh)
  return mesh
}
const pool = patch(0xffd57b, .48, [[0,.85],[.5,.45],[1,0]], 0)
const shadow = patch(0x3d2a1e, .22, [[0,.54],[.41,.48],[.63,.16],[1,0]], .0001)
shadow.position.x = .029
shadow.position.z = -.015
patch(0x1e1913, .13, [[0,.92],[.7,.75],[.82,.21],[1,0]], .0002)

const session = createSession()
const parts = new Map()
const shade = new T.Group()
scene.add(shade)

// The pleats use separate corners per panel to preserve the alternating
// facet normals. The return faces at both edges model the paper thickness.
const pleats = `
fn point(i,y,inside){
  let a=2*pi*i/144;
  let r=.165-.062*y+.008*(i%2)-inside*.001;
  vertex(r*cos(a),.153*y,-r*sin(a));
  let c=.53+.43*(i%2);
  color(c,c*.95,c*.86);
}
for i in 0..144 {
  let j=i+1;
  let k=count();
  point(i,0,0);point(j,0,0);point(j,1,0);point(i,1,0);
  quad(k,k+1,k+2,k+3);
  point(i,0,1);point(i,1,1);point(j,1,1);point(j,0,1);
  quad(k+4,k+5,k+6,k+7);
  quad(k,k+4,k+7,k+1);quad(k+3,k+2,k+6,k+5);
}`

function lamp(height) {
  const lift = height - .18
  return {
    version: 2,
    components: {
      collar: { params: { r: .022, h: .008 },
        part: { type: 'cylinder', radius: '$r', height: '$h' } },
      rim: { params: { r: .17 },
        part: { type: 'torus', radius: '$r', tubeRadius: .002 } }
    },
    parts: {
      foot: { use: 'collar', args: { r:.096,h:.006 },move:[0,.003,0] },
      base: { type:'revolve',profile:[[.096,.006],[.101,.01],[.101,.024],[.099,.03],[.095,.033],[.037,.036],[.029,.042],[.027,.049]] },
      trim: { use:'collar',args:{r:.1015,h:.002},move:[0,.014,0] },
      socket: { use:'collar',args:{r:.027,h:.011},move:[0,.054,0] },
      sleeve: { use:'collar',args:{r:.015,h:.112},move:[0,.115,0] },
      joint: { use:'collar',args:{r:.016,h:.012},move:[0,.17,0] },
      stem: { use:'collar',args:{r:.009,h:lift-.176},move:[0,(lift+.176)/2,0] },
      switch: { use:'collar',args:{r:.009,h:.012},move:[.058,.038,.026] },
      mount: { use:'collar',move:[0,.003,0] },
      core: { use:'collar',args:{r:.012,h:.155},move:[0,.0775,0] },
      paper: { type:'mesh',code:pleats },
      bottom: { use:'rim',args:{r:.163},move:[0,.001,0] },
      top: { use:'rim',args:{r:.103},move:[0,.153,0] },
      lid: { type:'revolve',profile:[[.108,.153],[.11,.155],[.106,.158],[.028,.168],[.022,.168]] },
      finial: { use:'collar',args:{r:.016,h:.012},move:[0,.174,0] }
    }
  }
}

const finishes = { foot:felt, base:enamel, sleeve:enamel, lid:enamel, paper }
const fixed = new Set(['foot','base','trim','socket','sleeve','joint','stem','switch'])
let pending = false
let displayed
async function update() {
  $('size').value = $('height').value+' cm'
  if (pending) return
  pending = true
  try {
    // Coalesce rapid inputs. Keep the warm session alive between edits.
    while (displayed !== $('height').value) {
      const value = $('height').value
      const height = Number(value) / 100
      const { parts: buffers, stats } = await session.build(lamp(height))
      for (const part of buffers) {
        if (!stats.built.includes(part.name)) continue
        const geometry = new T.BufferGeometry()
        for (const key of ['position','normal','color']) {
          if (part[key]) geometry.setAttribute(key,new T.BufferAttribute(part[key],3))
        }
        geometry.setIndex(new T.BufferAttribute(part.index,1))
        const existing = parts.get(part.name)
        if (existing) {
          existing.geometry.dispose()
          existing.geometry = geometry
        } else {
          const mesh = new T.Mesh(geometry, finishes[part.name] ?? brass)
          parts.set(part.name,mesh)
          const parent = fixed.has(part.name) ? scene : shade
          parent.add(mesh)
        }
      }
      shade.position.y = height - .18
      bulb.position.y = height - .105
      pool.scale.setScalar(height/.48)
      $('built').textContent = stats.built.length
      $('reused').textContent = stats.reused.length
      $('triangles').textContent = stats.triangles.toLocaleString('en-US')
      $('feedback').textContent = stats.reused.length ?
        'Only the stem changed. The shade moved as one assembly.' :
        'Slide to resize the stem and see which parts the worker reuses.'
      displayed = value
      frame()
    }
  } catch (error) {
    $('feedback').textContent = error.message
  } finally {
    pending = false
  }
}

function illuminate(on) {
  $('power').setAttribute('aria-pressed',String(on))
  $('power').textContent = on ? 'On' : 'Off'
  bulb.visible = pool.visible = on
  paper.emissiveIntensity = on ? .21 : 0
  draw()
}
$('power').onclick = () => illuminate(!bulb.visible)
$('height').oninput = update
illuminate(true)
update()
window.addEventListener('pagehide', event => { if (!event.persisted) session.dispose() })
