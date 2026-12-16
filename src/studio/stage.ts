// A small photo studio: one object, one softbox, one sheet of background. While something moves, each
// frame is the average of a few light positions. Once it is still, many more are averaged, which gives
// the soft shadows of a real softbox. Nothing is drawn after that until something moves again.
import * as T from 'three'

export interface Piece {
  object: T.Object3D
  /** The picture's height in world units, and the height of its middle. */
  tall: number
  middle: number
  /** Moves everything to `time` seconds after the start. Returns false once it has come to rest. */
  step: (time: number) => boolean
}
export interface Look {
  backdrop: T.Material
  key: { color: string; power: number; from: [number, number, number]; size: number }
  dome: { color: string; power: number }
  /** Glowing panels that only exist in reflections: position, size, brightness, colour. */
  panels: [x: number, y: number, z: number, w: number, h: number, k: number, color: string][]
  room: string
  env: number
  exposure: number
  turn: number
  height: number
}
export interface Frame { x: number; y: number; height: number }

const STILL = 72

export interface Stage {
  /** Starts the piece's movement from its beginning. */
  play: () => void
  /** Frees everything. Given a number of light positions, it first hands back a picture of the piece at rest. */
  close: (lights?: number) => HTMLCanvasElement | undefined
}

export function openStage(canvas: HTMLCanvasElement, look: Look, piece: Piece, frame: Frame, calm: boolean, onReady: () => void): Stage {
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true })
  const width = canvas.clientWidth, height = canvas.clientHeight, small = width < 700
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setSize(width, height, false)
  renderer.transmissionResolutionScale = 0.5
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene()
  // The camera never moves closer, it only zooms, so the object keeps one shape on every screen.
  const distance = piece.tall * 2.75, camera = new T.PerspectiveCamera(2 * Math.atan((piece.tall * height) / frame.height / 2 / distance) * 180 / Math.PI, width / height, 1, 200)
  camera.setViewOffset(width, height, width / 2 - frame.x, height / 2 - frame.y, width, height)

  const room = new T.Scene()
  room.background = new T.Color(look.room)
  for (const [x, y, z, w, h, k, color] of look.panels) {
    const panel = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k), side: T.DoubleSide }))
    panel.position.set(x, y, z)
    panel.lookAt(0, 2, 0)
    room.add(panel)
  }
  const pmrem = new T.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(room, 0.01, 0.1, 100, { size: 512 }).texture
  scene.environmentIntensity = look.env

  const shadow = (light: T.DirectionalLight, map: number, radius: number) => {
    light.castShadow = true
    light.shadow.mapSize.setScalar(map)
    light.shadow.radius = radius
    light.shadow.bias = -0.0003
    light.shadow.normalBias = 0.018
    Object.assign(light.shadow.camera, { left: -7, right: 7, top: 7.5, bottom: -6.5, near: 1, far: 60 })
    light.target.position.set(0, piece.middle, 0)
    scene.add(light, light.target)
  }
  const key = new T.DirectionalLight(look.key.color, look.key.power), dome = new T.DirectionalLight(look.dome.color, look.dome.power)
  shadow(key, small ? 1024 : 2048, 3)
  shadow(dome, 1024, 3)

  // One sheet that runs from the floor up the wall in a wide curve.
  const bend = [new T.Vector2(-40, 0)]
  for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI / 2; bend.push(new T.Vector2(9 + Math.sin(a) * 9, 9 - Math.cos(a) * 9)) }
  bend.push(new T.Vector2(18, 60))
  const sheet = new T.BufferGeometry()
  sheet.setAttribute('position', new T.Float32BufferAttribute(bend.flatMap((p) => [-80, p.y, -p.x, 80, p.y, -p.x]), 3))
  sheet.setIndex(bend.slice(1).flatMap((_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]))
  sheet.computeVertexNormals()
  const wall = new T.Mesh(sheet, look.backdrop)
  wall.receiveShadow = true
  scene.add(wall, piece.object)

  const size = renderer.getDrawingBufferSize(new T.Vector2())
  // A very large screen is drawn a little smaller while things move, and in full once they are still.
  const pixels = size.x * size.y, part = Math.min(1, Math.sqrt(2.4e6 / pixels))
  const target = (samples: number, part = 1) => new T.WebGLRenderTarget(Math.round(size.x * part), Math.round(size.y * part), { type: T.HalfFloatType, samples, depthBuffer: samples > 0 })
  const shot = target(small ? 2 : 4), quick = target(small ? 2 : 4, part), moving = target(0, part), still = target(0)
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  quad.frustumCulled = false
  const vertexShader = 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }'
  const add = new T.ShaderMaterial({
    uniforms: { map: { value: shot.texture }, part: { value: 1 } }, vertexShader, transparent: true, depthTest: false, depthWrite: false,
    fragmentShader: 'uniform sampler2D map; uniform float part; varying vec2 v; void main() { gl_FragColor = vec4(min(texture2D(map, v).rgb, vec3(12.)), part); }',
  })
  const show = new T.ShaderMaterial({
    uniforms: { a: { value: moving.texture }, b: { value: still.texture }, blend: { value: 0 } }, vertexShader, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D a, b; uniform float blend; varying vec2 v;
      void main() {
        gl_FragColor = vec4(mix(texture2D(a, v).rgb, texture2D(b, v).rgb, blend), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 128.;
      }`,
  })
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = look.exposure

  const view = { turn: 0, lift: 0, wantTurn: 0, wantLift: 0 }
  const aim = () => {
    const turn = look.turn + view.turn, lift = look.height + view.lift
    camera.position.set(Math.sin(turn) * Math.cos(lift) * distance, piece.middle + Math.sin(lift) * distance, Math.cos(turn) * Math.cos(lift) * distance)
    camera.lookAt(0, piece.middle, 0)
    camera.updateMatrixWorld()
  }
  // Spreads n points evenly over a square.
  const spread = (n: number) => [(n * 0.754877666 + 0.5) % 1, (n * 0.569840291 + 0.5) % 1]
  const from = new T.Vector3(...look.key.from), across = new T.Vector3(0, 1, 0).cross(from).normalize(), up = from.clone().cross(across).normalize()
  const expose = (n: number, into: T.WebGLRenderTarget, count: number) => {
    // With only a few light positions, keep them close and blur each shadow more, or the steps between them show.
    const size = look.key.size * (into === moving ? 0.2 : 1)
    key.shadow.radius = dome.shadow.radius = into === moving ? 9 : 3
    const [u, v] = spread(n), [r, s] = spread(n * 3 + 1)
    key.position.copy(from).addScaledVector(across, (u - 0.5) * size).addScaledVector(up, (v - 0.5) * size).add(key.target.position)
    const a = r * Math.PI * 2, low = Math.sqrt(s * 0.94)
    dome.position.set(Math.cos(a) * low, Math.sqrt(1 - low * low), Math.sin(a) * low).multiplyScalar(26).add(dome.target.position)
    camera.setViewOffset(width, height, width / 2 - frame.x + (u - 0.5) / renderer.getPixelRatio(), height / 2 - frame.y + (v - 0.5) / renderer.getPixelRatio(), width, height)
    const raw = into === moving ? quick : shot
    renderer.setRenderTarget(raw)
    renderer.render(scene, camera)
    add.uniforms.map.value = raw.texture
    add.uniforms.part.value = 1 / count
    quad.material = add
    renderer.autoClear = false
    renderer.setRenderTarget(into)
    renderer.render(quad, flat)
    renderer.autoClear = true
  }
  const present = (blend: number) => {
    show.uniforms.blend.value = blend
    quad.material = show
    renderer.setRenderTarget(null)
    renderer.render(quad, flat)
  }

  let some = small || pixels > 2e6 ? 2 : 4, before = 0, slow = 0, shown = false, fade = 340
  let ticket = 0, began = 0, resting = false, taken = 0, closed = false
  const tick = (now: number) => {
    ticket = 0
    if (closed) return
    if (shown) began ||= now + fade // the movement waits until this picture has replaced the finished one
    // A slower device gets fewer light positions while things move, so the movement stays smooth.
    if (!taken && now - before < 200 && some > 1) { slow = now - before > 22 ? slow + 1 : Math.max(0, slow - 1); if (slow > 3) { some--; slow = 0 } }
    before = now
    if (!resting) resting = !piece.step(calm ? 1e6 : (began ? Math.max(0, now - began) / 1000 : 0))
    view.turn += (view.wantTurn - view.turn) * 0.09
    view.lift += (view.wantLift - view.lift) * 0.09
    const gliding = Math.abs(view.wantTurn - view.turn) + Math.abs(view.wantLift - view.lift) > 0.0006
    if (!resting || gliding || !taken) {
      aim()
      for (let i = 1; i <= some; i++) expose(i, moving, i)
      present(0)
      taken = resting && !gliding ? 1 : 0
      if (taken) expose(1, still, 1)
    } else {
      const each = calm ? STILL : small ? 2 : 4
      for (let i = 0; i < each && taken < STILL; i++) expose(++taken, still, taken)
      present(T.MathUtils.smoothstep(taken, 8, 56))
    }
    if (!shown) {
      shown = true
      onReady()
      // Prepare what is still hidden now, so it does not cause a hitch when it first appears.
      renderer.setRenderTarget(shot)
      void renderer.compileAsync(scene, camera)
    }
    if (!resting || gliding || taken < STILL) wake()
  }
  const wake = () => { if (!ticket && !closed) ticket = requestAnimationFrame(tick) }
  const follow = (event: PointerEvent) => {
    if (calm || event.pointerType !== 'mouse') return
    view.wantTurn = (event.clientX / innerWidth - 0.5) * -0.34
    view.wantLift = (event.clientY / innerHeight - 0.5) * 0.12
    taken = 0
    wake()
  }
  addEventListener('pointermove', follow)
  wake()

  return {
    play() { began = 0; fade = 0; resting = false; taken = 0; wake() },
    close(lights = 0) {
      let last: HTMLCanvasElement | undefined
      if (lights) {
        piece.step(1e6)
        view.turn = view.lift = 0
        aim()
        for (let i = 1; i <= lights; i++) expose(i, still, i)
        present(1)
        last = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height })
        last.getContext('2d')!.drawImage(canvas, 0, 0)
      }
      closed = true
      cancelAnimationFrame(ticket)
      removeEventListener('pointermove', follow)
      scene.traverse((node) => {
        const mesh = node as T.Mesh
        if (!mesh.isMesh) return
        mesh.geometry.dispose()
        for (const material of [mesh.material].flat()) {
          for (const value of Object.values(material)) if (value instanceof T.Texture) value.dispose()
          material.dispose()
        }
      })
      for (const t of [shot, quick, moving, still]) t.dispose()
      pmrem.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      return last
    },
  }
}
