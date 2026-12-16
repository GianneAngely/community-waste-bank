// Surfaces. Every material here is computed from where a point lies on the object, so there are no image
// files, nothing to license and nothing to blur when the picture gets larger.
import * as T from 'three'

const NOISE = /* glsl */ `
varying vec3 vAt; varying vec3 vFace; varying float vSeed;
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return noise(p) * .5 + noise(p * 2.03 + 7.) * .26 + noise(p * 4.1 + 3.) * .14 + noise(p * 8.3) * .1; }
vec3 relief(vec3 n, float h) {
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1);
  return normalize(abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
}
`

/** Adds a piece of surface shader. It may change `diffuseColor`, `roughnessFactor`, `metalnessFactor` and add to `height` (world units). */
export function surface<M extends T.MeshStandardMaterial>(material: M, glsl: string): M {
  if (glsl.includes('vUv')) material.defines = { ...material.defines, USE_UV: '' }
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vFace; varying float vSeed;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vAt = position; vFace = normal; vSeed = 0.;
        #ifdef USE_INSTANCING
          vSeed = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.9, 78.2, 37.7))) * 4375.5);
        #endif`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}`)
      .replace('#include <lights_physical_fragment>', `{
        float height = 0.; vec3 at = vAt, face = normalize(vFace);
        ${glsl}
        normal = relief(normal, height);
      }
      #include <lights_physical_fragment>`)
  }
  material.customProgramCacheKey = () => glsl
  return material
}

const physical = (options: T.MeshPhysicalMaterialParameters) => new T.MeshPhysicalMaterial(options)

/** Paint baked on steel. Corners are chipped to the metal, with rust creeping under the edge. */
export const enamel = (color: string) => surface(physical({ color, roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.12 }), /* glsl */ `
  float corner = smoothstep(.04, .3, 1. - max(abs(face.z), length(face.xy)));
  float foot = smoothstep(1.1, .1, at.y);
  float big = fbm(at * 1.15 + 11.), fine = noise(at * 8.) * .6 + noise(at * 17.) * .4;
  float wear = big * .55 + fine * .45 + corner * .13 + foot * .05;
  float chip = smoothstep(.69, .697, wear), halo = smoothstep(.635, .69, wear) * (1. - chip);
  vec3 steel = mix(vec3(.035, .03, .03), vec3(.2, .07, .022), smoothstep(.4, .62, fbm(at * 14.)));
  float streak = smoothstep(.5, .8, fbm(at * vec3(5., .55, 5.) + 9.)) * .16 + foot * .12 * fine * 2.;
  float scratch = smoothstep(.94, .97, noise(vec3(at.x * 3. + at.y * 22., at.y * 2., at.z * 3.))) * smoothstep(.5, .6, big);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.4, .25, .11), streak);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .13, .03), halo * .6);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.25, .22, .18), scratch * .5);
  diffuseColor.rgb = mix(diffuseColor.rgb, steel, chip);
  roughnessFactor = mix(roughnessFactor + streak + fine * .12, .68, chip);
  height += -.02 * chip + .004 * fbm(at * 2.6) + .0005 * noise(at * 46.);`)

/** Turned or brushed metal. `round` puts the brush marks in circles round the y axis. */
export const metal = (color: string, roughness: number, round = false) => surface(physical({ color, metalness: 1, roughness }), /* glsl */ `
  float mark = ${round ? 'noise(vec3(length(at.xz) * 90., at.y * 60., 2.))' : 'noise(vec3(at.x * 1.5, at.y * 130., at.z * 130.))'};
  float smear = fbm(at * 1.9 + 3.);
  roughnessFactor = clamp(roughnessFactor + (mark - .5) * ${(roughness * 0.5).toFixed(3)} + (smear - .45) * .3, .04, 1.);
  diffuseColor.rgb *= .86 + .2 * smear;
  height += mark * ${(roughness * 0.0012).toFixed(6)} + ${roughness > 0.2 ? '.003' : '0.'} * smoothstep(.6, .75, fbm(at * 3.));`)

export const paperSheet = (color: string) => surface(physical({ color, roughness: 0.95 }), /* glsl */ `
  float grain = fbm(at * vec3(.5, .5, .5));
  diffuseColor.rgb *= .97 + .06 * grain;
  height += .0022 * noise(at * 13.) + .0012 * noise(at * 31.);`)

/** Woven plastic tape, the white sacks rice and feed come in. */
export const woven = () => surface(physical({ color: '#f1eee4', roughness: 0.5, side: T.DoubleSide, sheen: 0.4, sheenRoughness: 0.5 }), /* glsl */ `
  vec2 w = vUv * vec2(330., 118.); vec2 c = fract(w) - .5; vec2 id = floor(w);
  float over = mod(id.x + id.y, 2.);
  float tape = over > .5 ? (1. - 3.2 * c.x * c.x) : (1. - 3.2 * c.y * c.y);
  float gap = smoothstep(.44, .5, max(abs(c.x), abs(c.y)));
  float tone = hash(vec3(over > .5 ? id.x : id.y, over, 3.));
  diffuseColor.rgb *= (.88 + .16 * tone) * (1. - .22 * gap);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .33, .2), .34 * smoothstep(.48, .8, fbm(at * 1.4 + 6.)) + .25 * smoothstep(.5, -.2, at.y));
  float band = abs(abs(fract(vUv.x * 2.) - .5) - .07);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .02, .012), .85 * (1. - smoothstep(.018, .021, band)));
  roughnessFactor += .2 * gap - .1 * tone;
  height += .0022 * tape + .006 * fbm(at * vec3(5., 2., 5.));`)

export const rubber = () => physical({ color: '#17150f', roughness: 0.75 })

/** Thin clear plastic: see-through face on, milky at its edges, with reflections at full strength. */
export function film(color: string, thin: number, thick: number, glsl: string) {
  const material = surface(physical({ color, roughness: 0.06, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, envMapIntensity: 1.5 }), glsl)
  const dress = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    dress.call(material, shader, renderer)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <opaque_fragment>', `
        float edge = 1. - abs(dot(normal, normalize(vViewPosition))), veil = mix(${thin.toFixed(3)}, ${thick.toFixed(3)}, edge * edge * edge);
        gl_FragColor = vec4(totalDiffuse * veil + totalSpecular, veil);`)
      .replace('#include <premultiplied_alpha_fragment>', '')
  }
  material.customProgramCacheKey = () => `film ${thin} ${thick} ${glsl}`
  return material
}

/** Only the reflections of a pane of glass: black, added on top of what is behind it. */
export const pane = () => surface(physical({ color: '#000', roughness: 0.03, transparent: true, blending: T.AdditiveBlending, depthWrite: false }), /* glsl */ `
  roughnessFactor += .22 * smoothstep(.55, .8, fbm(at * vec3(1.1, 2.6, 1.) + 5.));
  height += .004 * fbm(at * 1.2);`)

export function canvasMap(width: number, height: number, draw: (pen: CanvasRenderingContext2D) => void) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height })
  draw(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}

/** Turns a profile round the y axis. A profile that ends lower than it starts is read backwards, so its outside faces out. */
export const lathe = (points: [number, number][], around = 64) =>
  new T.LatheGeometry((points[0][1] > points.at(-1)![1] ? points.toReversed() : points).map(([x, y]) => new T.Vector2(x, y)), around)

/** Cut edges of corrugated board show the wave between two sheets. */
export const board = () => surface(new T.MeshPhysicalMaterial({ roughness: 0.92, vertexColors: true }), /* glsl */ `
  float kind = fract(vColor.r * 91.7 + vColor.b * 37.);
  if (abs(face.y) < .6) {
    float run = abs(face.z) > abs(face.x) ? at.x : at.z, v = vUv.y, wave = .5 + .33 * sin(run * 78. + kind * 40. + noise(at * 3.) * 3.);
    bool open = (abs(face.z) > abs(face.x)) == (kind > .42);
    float ply = smoothstep(.1, .16, v) * smoothstep(.9, .84, v);
    float flute = open ? smoothstep(.2, .09, abs(v - wave)) : .55 + .3 * noise(vec3(run * 20., v * 3., kind * 9.));
    float hole = ply * (1. - flute);
    diffuseColor.rgb *= mix(1.06, .2, hole);
    height -= .012 * hole;
  }
  diffuseColor.rgb *= .84 + .3 * fbm(at * vec3(1.6, 5., 1.6));
  diffuseColor.rgb *= 1. - .35 * smoothstep(.62, .75, fbm(at * 2.4 + 8.)) * .7;
  height += .003 * noise(at * vec3(40., 60., 40.));`)

/** The side of a stack of paper. */
export const pages = () => surface(new T.MeshPhysicalMaterial({ roughness: 0.85, vertexColors: true }), /* glsl */ `
  float leaf = noise(vec3(at.x * 2.2, at.y * 190., at.z * 2.2)), curl = noise(vec3(at.x * 7., at.y * 60., at.z * 7.));
  float side = step(abs(face.y), .6);
  diffuseColor.rgb *= mix(1., .58 + .5 * leaf, side) * (.86 + .22 * curl);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.82, .68, .46), smoothstep(.45, .75, fbm(at * 1.3 + 2.)) * .6);
  height += side * (.006 * leaf + .01 * curl);`)

/** Old iron. */
export const rust = () => surface(new T.MeshPhysicalMaterial({ roughness: 0.85, metalness: 0.35 }), /* glsl */ `
  float a = fbm(at * 5. + vSeed * 40.), b = noise(at * 34.);
  diffuseColor.rgb = mix(vec3(.11, .05, .03), vec3(.4, .14, .035), smoothstep(.3, .62, a)); diffuseColor.rgb *= .7 + .5 * b;
  height += .006 * b + .006 * step(.5, fract(at.y * 9.)) * step(.3, vSeed);`)

/** A printed drink can, creased. */
export const lid = () => surface(new T.MeshPhysicalMaterial({ metalness: 1, roughness: 0.26 }), /* glsl */ `
  float crease = abs(noise(at * 13. + vSeed * 20.) - .5);
  float bare = max(smoothstep(.4, .0, length(at.xz) - .0) * .0, step(.62, noise(at * 5. + vSeed * 50.)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82), bare * .85);
  roughnessFactor += .25 * noise(at * 9.);
  height += .018 * crease;`)
