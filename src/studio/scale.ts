// The dial scale: enamelled steel, a glass face, and a sack of bottles on the pan.
// Dark hand: kilograms sent to recyclers. Red hand: everything collected so far.
import * as T from 'three'
import { canvasMap, enamel, film, lathe, metal, pane, paperSheet, random, rubber, surface, woven } from './matter'
import type { Look, Piece } from './stage'

export const MARIGOLD = '#e8960c'

export const scaleLook = (): Look => ({
  backdrop: paperSheet(MARIGOLD),
  key: { color: '#fff0d8', power: 3.5, from: [-14, 17, 13], size: 9 },
  dome: { color: '#ffe2b4', power: 0.95 },
  room: '#75695a',
  panels: [
    [-13, 10, 8, 9, 14, 8, '#fff6ea'],
    [13, 6, 5, 1.6, 16, 9, '#fff3e0'],
    [1, 17, 2, 12, 4, 4, '#fffaf2'],
    [7, 3, 17, 5, 14, 0.02, '#2a1806'],
    [-3, 9, 17, 12, 1.6, 5, '#fff6ea'],
    [-6, 1, 17, 3, 8, 1.2, '#ffe9c8'],
    [-4, 7, -15, 14, 9, 1.3, '#ffd9a0'],
    [0, -9, 0, 40, 40, 0.8, '#c99a55'],
  ],
  env: 0.5, exposure: 1, turn: -0.4, height: 0.16,
})

const DIAL = 1.36, DIAL_Y = 2.28, FRONT = 1.02

/** The next round number a dial could be made for. */
export const dialMax = (grams: number) => {
  const kg = Math.max(grams / 1000, 10), step = 10 ** Math.floor(Math.log10(kg))
  return [1, 2, 5, 10].map((n) => n * step).find((n) => n >= kg * 1.02)! * 1000
}

function face(max: number) {
  return canvasMap(1536, 1536, (pen) => {
    pen.translate(768, 768)
    pen.fillStyle = '#f7f1e1'; pen.fillRect(-768, -768, 1536, 1536)
    // Sunlight has yellowed the rim of the card.
    const age = pen.createRadialGradient(0, 0, 420, 0, 0, 768)
    age.addColorStop(0, 'rgba(190,140,60,0)'); age.addColorStop(1, 'rgba(170,112,36,.32)')
    pen.fillStyle = age; pen.fillRect(-768, -768, 1536, 1536)
    pen.fillStyle = pen.strokeStyle = '#1d1712'
    pen.lineWidth = 5
    pen.beginPath(); pen.arc(0, 0, 690, 0, 7); pen.stroke()
    for (let i = 0; i < 200; i++) {
      pen.save(); pen.rotate((i / 200) * Math.PI * 2)
      const big = i % 20 === 0, mid = i % 10 === 0
      pen.fillRect(big ? -6 : mid ? -4 : -1.8, -690, big ? 12 : mid ? 8 : 3.6, big ? 92 : mid ? 70 : 42)
      pen.restore()
    }
    pen.textAlign = 'center'; pen.textBaseline = 'middle'
    pen.font = `700 ${max >= 1e6 ? 92 : 108}px "Instrument Sans Variable"`
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, text = String((max / 1000) * (i / 10))
      pen.fillText(text, Math.sin(a) * 482, -Math.cos(a) * 512 + 6)
    }
    pen.font = '600 92px "Instrument Sans Variable"'; pen.fillText('kg', 0, 246)
  })
}

function bottle(height: number, r: number) {
  const p = (x: number, y: number): [number, number] => [x * r, y * height]
  const ribs: [number, number][] = Array.from({ length: 25 }, (_, i) => p(0.97 + 0.03 * Math.cos((i / 24) * Math.PI * 12), 0.1 + i * 0.011))
  const body = lathe([p(0, 0.035), p(0.35, 0.03), p(0.62, 0), p(0.85, 0.008), p(0.97, 0.04), p(1, 0.08), ...ribs, p(0.94, 0.4), p(0.94, 0.62), p(1, 0.645), p(0.99, 0.69), p(0.9, 0.76), p(0.68, 0.84), p(0.44, 0.895), p(0.35, 0.91), p(0.35, 0.93), p(0.42, 0.932), p(0.42, 0.94), p(0.34, 0.945), p(0.34, 0.965)], 48)
  const cap = lathe([p(0, 1), p(0.36, 1), p(0.4, 0.992), p(0.405, 0.955), p(0.405, 0.947), p(0, 0.947)], 60)
  const label = lathe([p(0.955, 0.41), p(0.958, 0.42), p(0.958, 0.6), p(0.955, 0.61)], 48)
  // A few dents: nobody brings in a perfect bottle.
  return { body, cap, label }
}

/** Lets a tube of cloth settle over a heap of round things, then keeps the shape it came to rest in. */
function sack() {
  const rnd = random(11), NU = 132, NV = 50, L = 3.9, RING = 1.66
  const balls: [number, number, number, number][] = [[0, 2.3, 0, 0.98]]
  for (let layer = 0; layer < 4; layer++)
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + layer * 0.5 + rnd() * 0.35, r = [1.08, 1.12, 1.02, 0.72][layer]
      balls.push([Math.cos(a) * r, 0.44 + layer * 0.6 + rnd() * 0.12, Math.sin(a) * r, 0.42 + rnd() * 0.17])
    }
  const count = NU * NV, at = new Float32Array(count * 3), old = new Float32Array(count * 3)
  for (let v = 0; v < NV; v++) for (let u = 0; u < NU; u++) {
    const i = (v * NU + u) * 3, a = (u / NU) * Math.PI * 2, s = (v / (NV - 1)) * L, r = s < 0.3 ? 1.2 + s * 1.6 : 1.68 + 0.05 * Math.sin(a * 9 + v * 0.1)
    at[i] = Math.cos(a) * r; at[i + 1] = 0.02 + Math.max(0, s - 0.12); at[i + 2] = Math.sin(a) * r
  }
  old.set(at)
  const du = (Math.PI * 2 * RING) / NU, dv = L / (NV - 1), links: [number, number, number, number][] = []
  const id = (u: number, v: number) => v * NU + ((u + NU) % NU)
  for (let v = 0; v < NV; v++) for (let u = 0; u < NU; u++) {
    links.push([id(u, v), id(u + 1, v), du * (v > NV - 9 ? 1.06 : 1), 1])
    if (v + 1 < NV) {
      links.push([id(u, v), id(u, v + 1), dv, 1])
      links.push([id(u, v), id(u + 1, v + 1), Math.hypot(du, dv), 0.35], [id(u + 1, v), id(u, v + 1), Math.hypot(du, dv), 0.35])
    }
    links.push([id(u, v), id(u + 2, v), du * 2, 0.12])
    if (v + 2 < NV) links.push([id(u, v), id(u, v + 2), dv * 2, 0.12])
  }
  for (let step = 0; step < 170; step++) {
    for (let i = 0; i < at.length; i++) {
      const move = (at[i] - old[i]) * 0.94
      old[i] = at[i]
      at[i] += move + (i % 3 === 1 ? -0.0016 : 0)
    }
    for (let pass = 0; pass < 4; pass++)
      for (const [a, b, rest, stiff] of links) {
        const i = a * 3, j = b * 3, x = at[j] - at[i], y = at[j + 1] - at[i + 1], z = at[j + 2] - at[i + 2]
        const d = Math.sqrt(x * x + y * y + z * z) || 1, k = ((d - rest) / d) * 0.5 * stiff
        at[i] += x * k; at[i + 1] += y * k; at[i + 2] += z * k
        at[j] -= x * k; at[j + 1] -= y * k; at[j + 2] -= z * k
      }
    // Somebody holds the mouth open while the sack fills, then lets go.
    if (step < 130) for (let u = 0; u < NU; u++) {
      const i = id(u, NV - 1) * 3, a = (u / NU) * Math.PI * 2, r = 1.12 + 0.09 * Math.sin(a * 3) + 0.05 * Math.sin(a * 7 + 1)
      at[i] = Math.cos(a) * r; at[i + 1] = 3.02 + 0.1 * Math.sin(a * 2 + 1); at[i + 2] = Math.sin(a) * r
    }
    for (let i = 0; i < at.length; i += 3) {
      for (const [bx, by, bz, r] of balls) {
        const x = at[i] - bx, y = at[i + 1] - by, z = at[i + 2] - bz, d2 = x * x + y * y + z * z
        if (d2 >= r * r || !d2) continue
        const k = r / Math.sqrt(d2)
        at[i] = bx + x * k; at[i + 1] = by + y * k; at[i + 2] = bz + z * k
        for (let n = 0; n < 3; n++) old[i + n] += (at[i + n] - old[i + n]) * 0.6
      }
      if (at[i + 1] < 0.015) { at[i + 1] = 0.015; old[i] += (at[i] - old[i]) * 0.7; old[i + 2] += (at[i + 2] - old[i + 2]) * 0.7 }
    }
  }
  const geometry = new T.BufferGeometry(), position: number[] = [], uv: number[] = [], index: number[] = []
  for (let v = 0; v < NV; v++) for (let u = 0; u <= NU; u++) {
    const i = id(u, v) * 3
    position.push(at[i], at[i + 1], at[i + 2]); uv.push(u / NU, v / (NV - 1))
    if (v + 1 < NV && u < NU) { const a = v * (NU + 1) + u, b = a + NU + 1; index.push(a, b, a + 1, b, b + 1, a + 1) }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  // The two sides of the seam are one thread.
  const n = geometry.attributes.normal
  for (let v = 0; v < NV; v++) {
    const a = v * (NU + 1), b = a + NU, m = new T.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize()
    n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z)
  }
  return geometry
}

export interface Reading { sent: [before: number, now: number]; collected: [before: number, now: number]; drop: boolean; onCount: (grams: number) => void }

export function buildScale(reading: Reading): Piece {
  const object = new T.Group(), top = new T.Group(), load = new T.Group(), rnd = random(5)
  const put = (geometry: T.BufferGeometry, material: T.Material, into: T.Object3D = object, casts = true) => {
    const mesh = new T.Mesh(geometry, material)
    mesh.castShadow = casts; mesh.receiveShadow = true
    into.add(mesh)
    return mesh
  }

  // Housing: one pressed shell, wide at the foot and round at the shoulders.
  const s = new T.Shape()
  s.moveTo(-1.62, 0.2); s.lineTo(1.62, 0.2); s.quadraticCurveTo(1.82, 0.2, 1.8, 0.42)
  s.bezierCurveTo(1.74, 1.1, 1.56, 1.5, 1.55, 2.3); s.lineTo(1.55, 3.0); s.quadraticCurveTo(1.55, 3.78, 0.78, 3.78)
  s.lineTo(-0.78, 3.78); s.quadraticCurveTo(-1.55, 3.78, -1.55, 3.0); s.lineTo(-1.55, 2.3)
  s.bezierCurveTo(-1.56, 1.5, -1.74, 1.1, -1.8, 0.42); s.quadraticCurveTo(-1.82, 0.2, -1.62, 0.2)
  const shell = new T.ExtrudeGeometry(s, { depth: 1.6, bevelSize: 0.16, bevelThickness: 0.2, bevelSegments: 10, curveSegments: 40 }).translate(0, 0, -0.8)
  const paint = enamel('#efe9da')
  put(shell, paint)
  // A seam and two screws, where the front plate meets the case.
  const steel = metal('#c9c6bf', 0.26), polished = metal('#e4e1da', 0.12)
  for (const x of [-1.42, 1.42]) for (const y of [0.52]) {
    const screw = put(lathe([[0, 0.05], [0.07, 0.048], [0.1, 0.02], [0.105, 0]], 24).rotateX(Math.PI / 2), steel)
    screw.position.set(x, y, 1.0)
    const slot = put(new T.BoxGeometry(0.15, 0.02, 0.02), rubber()); slot.position.set(x, y, 1.046); slot.rotation.z = x
  }
  for (const x of [-1.35, 1.35]) for (const z of [-0.65, 0.65]) put(new T.CylinderGeometry(0.19, 0.22, 0.2, 32), rubber()).position.set(x, 0.1, z)

  // Dial: bezel, card, hands, glass.
  const dial = new T.Group()
  dial.position.set(0, DIAL_Y, FRONT); object.add(dial)
  put(lathe([[DIAL - 0.07, 0.02], [DIAL - 0.07, 0.12], ...Array.from({ length: 17 }, (_, i): [number, number] => [DIAL + 0.04 - 0.11 * Math.cos((i / 16) * Math.PI), 0.12 + 0.13 * Math.sin((i / 16) * Math.PI)]), [DIAL + 0.15, -0.06]], 128).rotateX(Math.PI / 2), polished, dial)
  const max = dialMax(Math.max(...reading.collected, ...reading.sent))
  const card = new T.CircleGeometry(DIAL - 0.04, 96)
  const cardMat = surface(new T.MeshPhysicalMaterial({ map: face(max), roughness: 0.62 }), 'diffuseColor.rgb *= .95 + .1 * fbm(at * 3.); height += .001 * noise(at * 30.);')
  put(card, cardMat, dial).position.z = 0.015
  const hand = (shape: T.Shape, z: number, material: T.Material) => {
    const mesh = put(new T.ExtrudeGeometry(shape, { depth: 0.012, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }), material, dial)
    mesh.position.z = z
    return mesh
  }
  const long = new T.Shape(); long.moveTo(-0.045, -0.3); long.lineTo(-0.034, 0.7); long.lineTo(0, 1.17); long.lineTo(0.034, 0.7); long.lineTo(0.045, -0.3); long.absarc(0, -0.36, 0.1, 0.9, Math.PI - 0.9, true)
  const thin = new T.Shape(); thin.moveTo(-0.014, -0.34); thin.lineTo(-0.01, 1.2); thin.lineTo(0.01, 1.2); thin.lineTo(0.014, -0.34)
  const red = hand(thin, 0.06, new T.MeshPhysicalMaterial({ color: '#b3160c', roughness: 0.35, clearcoat: 0.5 }))
  const dark = hand(long, 0.095, new T.MeshPhysicalMaterial({ color: '#15110d', roughness: 0.3, clearcoat: 0.6 }))
  put(lathe([[0, 0.165], [0.06, 0.16], [0.1, 0.135], [0.11, 0.1], [0.11, 0.02]], 48).rotateX(Math.PI / 2), polished, dial)
  const dome = lathe(Array.from({ length: 25 }, (_, i): [number, number] => { const r = (i / 24) * (DIAL - 0.03); return [r, 0.2 + 0.11 * (1 - (r / DIAL) ** 2)] }), 96).rotateX(Math.PI / 2)
  put(dome, pane(), dial, false)

  // Column and pan. They sink a little under the load.
  object.add(top)
  put(lathe([[0, 3.98], [0.62, 3.98], [0.66, 3.96], [0.66, 3.9]], 64), polished, object)
  put(lathe([[0, 4.36], [0.3, 4.36], [0.3, 3.7]], 48), steel, top)
  for (let i = 0; i < 4; i++) { const arm = put(new T.BoxGeometry(1.8, 0.09, 0.16).translate(0.9, 0, 0), steel, top); arm.position.y = 4.36; arm.rotation.y = Math.PI / 4 + (i * Math.PI) / 2; arm.rotation.z = 0.02 }
  put(lathe([[0, 4.42], [1.75, 4.42], [2.0, 4.45], [2.16, 4.55], [2.24, 4.72], [2.27, 4.735], [2.3, 4.72], [2.3, 4.7], [2.22, 4.52], [2.04, 4.41], [1.78, 4.375], [0, 4.375]], 128), metal('#d8d6d0', 0.2, true), top)

  // The sack, full of bottles.
  load.position.y = 4.43; top.add(load)
  put(sack(), woven(), load).rotation.y = 0.6
  const { body, cap, label } = bottle(1.75, 0.31)
  const tints = ['#eef6f6', '#ffffff', '#d5edf2', '#ffffff'], caps = ['#f4f2ec', '#b3160c', '#f4f2ec', '#b3160c', '#24506e', '#f4f2ec']
  const plastic = tints.map((tint) => film(tint, 0.1, 0.75, 'height += .02 * fbm(at * 3. + 2.) + .012 * abs(noise(at * 7.) - .5);'))
  const poses: [number, number, number, number, number][] = [[0.08, 2.75, 0.02, 0.06, -0.12], [-0.5, 2.5, 0.12, 0.1, 0.3], [0.58, 2.48, 0.06, 0.12, -0.34], [-0.1, 2.5, -0.52, -0.3, 0.1], [0.34, 2.36, 0.48, 0.3, -0.16], [-0.24, 2.3, 0.56, 0.36, 0.16], [-0.6, 2.34, -0.38, -0.2, 0.4], [0.56, 2.36, -0.45, -0.3, -0.3]]
  const labelMat = surface(new T.MeshPhysicalMaterial({ color: '#f3f1ea', roughness: 0.4, side: T.DoubleSide }), `
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.48, .02, .012), smoothstep(.79, .8, at.y) * smoothstep(1., .99, at.y));
    height += .006 * fbm(at * 6.);`)
  poses.forEach(([x, y, z, rx, rz], i) => {
    const one = new T.Group()
    one.position.set(x, y - 0.65, z); one.rotation.set(rx, rnd() * 6, rz, 'YXZ'); one.rotation.set(rx, 0, rz)
    put(body, plastic[i % plastic.length], one)
    put(cap, surface(new T.MeshPhysicalMaterial({ color: caps[i % caps.length], roughness: 0.38 }), 'float a = atan(at.z, at.x); height += .004 * sin(a * 60.) * step(.1, length(at.xz));'), one)
    if (i % 3 !== 1) put(label, labelMat, one)
    load.add(one)
  })

  const { sent, collected, drop, onCount } = reading
  const FALL = 0.62, START = 0.45
  const ring = (t: number) => t <= 0 ? 0 : 1 - Math.exp(-1.75 * t) * Math.cos(t * 6.2)
  const turn = (grams: number) => -(grams / max) * Math.PI * 2
  let told = -1
  return {
    object, tall: 8.75, middle: 3.98,
    step(time) {
      const t = drop ? time - START : 1e6, after = ring(t - FALL)
      const high = t < 0 ? 1 : Math.max(0, 1 - (t / FALL) ** 2)
      load.position.y = 4.43 + high * 6.5
      top.position.y = -0.13 * after
      const squash = t > FALL ? Math.exp(-5 * (t - FALL)) * Math.cos((t - FALL) * 17) * 0.09 : -0.03 * Math.min(1, Math.max(0, t / FALL))
      load.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5)
      dark.rotation.z = turn(sent[0] + (sent[1] - sent[0]) * after)
      red.rotation.z = turn(collected[0] + (collected[1] - collected[0]) * after)
      const count = Math.round((sent[0] + (sent[1] - sent[0]) * Math.min(1, after < 1 && t - FALL < 0.3 ? Math.max(0, after) : 1 - Math.exp(-3.2 * Math.max(0, t - FALL)))) / 1000) * 1000
      const shown = t - FALL > 2.2 ? sent[1] : count
      if (shown !== told) onCount((told = shown))
      return t - FALL < 3.6
    },
  }
}
