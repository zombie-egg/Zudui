import * as T from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { Kit } from './kit'
import { buildWings } from './wings'
import { buildFoyer } from './foyer'

const { sin, cos, PI } = Math
const tau = PI * 2,
  white = '#edece6',
  trim = '#8f9897',
  steel = 'steel'
const V = T.Vector3
const rise = 5.42
const border = new T.CatmullRomCurve3(
  [
    [-14.2, -5],
    [-13.8, -10],
    [-10, -11.8],
    [1, -11.85],
    [7, -11.7],
    [11, -12.7],
    [14, -11.5],
    [14.9, -8.5],
    [14.1, -4],
    [14.2, 5.8],
    [14.7, 9.7],
    [12.4, 12.2],
    [7, 11.7],
    [0, 11.6],
    [-10, 11.7],
    [-13.5, 10.1],
    [-14.2, 7],
  ].map(([x, z]) => new V(x, 0, z)),
  true,
)
function edge(t: number, y: number, d = 0) {
  const p = border.getPointAt(t)
  const v = border.getTangentAt(t)
  return p.set(p.x + d * v.z, y, p.z - d * v.x)
}
// The gallery follows the same rounded outline as the opening in the slab.
const rail = border.getSpacedPoints(320)
export function onGallery(x: number, z: number) {
  let nearest = Infinity
  for (const p of rail) nearest = Math.min(nearest, (p.x - x) ** 2 + (p.z - z) ** 2)
  // The visitor starts on the outside and cannot cross the minimum distance
  // to the rail in a movement step. Leave clearance around the reading desks.
  if (nearest < 0.55 ** 2 || nearest > 4.1 ** 2) return false
  const u = Math.abs(x),
    v = Math.abs(z)
  if ((v - 13.22) ** 2 + Math.min((u - 5.6) ** 2, (u - 13) ** 2) < 0.81 ** 2) return false
  if ((u - 16) ** 2 + Math.min((z + 9.3) ** 2, (v - 3.55) ** 2, (z - 11) ** 2) < 0.83 ** 2) return false
  if (v > 16 && Math.min(Math.abs(u - 4), Math.abs(u - 12)) < 0.93) return false
  return true
}
type Path = (t: number) => T.Vector3
function ribbon(k: Kit, lower: Path, upper: Path, m: string, n = 160) {
  const a: number[] = [],
    idx: number[] = []
  for (let i = 0; i <= n; i++) {
    a.push(...lower(i / n).toArray(), ...upper(i / n).toArray())
    const j = 2 * i
    if (i) idx.push(j - 2, j - 1, j, j, j - 1, j + 1)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(a, 3))
  g.setIndex(idx)
  k.mesh(g, m)
}
function tube(k: Kit, points: T.Vector3[], r: number, m = steel) {
  k.mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), points.length, r, 6, false), m)
}
function atrium(k: Kit) {
  // Slab cutouts, soffits, glazing and handrails share one continuous footprint.
  const floor = new T.Shape()
  floor.moveTo(-32, -26)
  floor.lineTo(32, -26)
  floor.lineTo(32, 26)
  floor.lineTo(-32, 26)
  floor.closePath()
  const path = new T.Path(border.getSpacedPoints(192).map((p) => new T.Vector2(p.x, -p.z)))
  floor.holes.push(path)
  for (const y of [rise, 2 * rise, 3 * rise]) {
    const cut = new T.ShapeGeometry(floor).rotateX(-PI / 2)
    k.mesh(cut, white, 0, y - 0.82, 0)
    k.mesh(cut, '#d1cfc3', 0, y, 0)
    for (const [lo, hi, depth, m] of [
      [-0.84, -0.54, 0, '#a1afae'],
      [-0.55, 0.08, -0.05, white],
      [0.08, 0.14, 0, steel],
      [-0.84, -0.8, -0.025, 'light'],
    ] as const) {
      ribbon(
        k,
        (t) => edge(t, y + lo, depth),
        (t) => edge(t, y + hi, depth),
        m,
      )
    }
    if (y < 3 * rise) {
      // Leave a break in the railing at the spiral stair landing.
      const onRail = (t: number) => 0.1075 + t * (1 - 0.1075 + 0.07)
      const at = (t: number, h: number) => edge(onRail(t) % 1, y + h, 0.08)
      ribbon(
        k,
        (t) => at(t, 0.12),
        (t) => at(t, 1.16),
        'glass',
      )
      for (const d of [0.22, 1.16])
        tube(
          k,
          Array.from({ length: 161 }, (_, i) => at(i / 160, d)),
          d > 1 ? 0.04 : 0.016,
        )
      for (let j = 0; j < 72; j++) {
        const p = at(j / 72, 0.64)
        k.cyl(p.x, p.y, p.z, 0.018, 0.018, 1.06, steel, 8)
      }
      for (let i = 0; i < 40; i++) {
        const p = edge(i / 40, y + 0.73, 5.8),
          a = border.getTangentAt(i / 40),
          rot = Math.atan2(-a.z, a.x)
        k.box(p.x, p.y, p.z, 1.66, 0.068, 0.76, 'oak', rot)
        k.box(p.x, p.y - 0.39, p.z, 1.22, 0.72, 0.34, '#796557', rot)
        k.box(p.x - 0.72 * a.z, p.y + 0.06, p.z + 0.72 * a.x, 0.54, 0.66, 0.081, '#566568', rot)
      }
      for (const s of [-1, 1]) {
        for (let j = -10; j <= 10; j++) {
          k.box(j * 2.06, y + 2, s * 21, 2.05, 4, 0.14, '#ac9581')
          k.box(j * 2.06, y + 1.55, s * 20.88, 1.92, 3.1, 0.075, '#475354')
          k.box(j * 2.06, y + 1.62, s * 20.8, 1.77, 2.92, 0.04, j % 3 === 0 ? '#6e8382' : '#687373')
          k.box(j * 2.06, y + 1.55, s * 20.76, 0.053, 3.1, 0.042, '#3f5154')
          k.box(j * 2.06, y + 2.55, s * 20.74, 1.93, 0.073, 0.046, '#3f5154')
          if (j % 3 === 0) k.box(j * 2.06, y + 3.96, s * 19.85, 3.54, 0.07, 0.12, 'light')
        }
        for (const u of [-12, -4, 4, 12]) {
          k.box(u, y + 2.09, s * 16.64, 0.24, 4.2, 0.19, '#775a44')
          k.box(u, y + 1.92, s * 16.48, 1.22, 1.49, 0.15, '#efe2c7')
          k.box(u, y + 2.29, s * 16.36, 1.09, 0.59, 0.084, '#9d5940')
        }
      }
      for (const x of [-23, 23])
        for (let i = -9; i <= 9; i++) {
          k.box(x, y + 1.28, i * 2, 1, 2.56, 1.8, 'wood')
          for (let r = 0; r < 5; r++) {
            k.box(x - Math.sign(x) * 0.51, y + 0.32 + r * 0.46, i * 2, 0.04, 0.39, 1.74, 'walnut')
            for (let t = 0; t < 12; t++)
              k.box(
                x - Math.sign(x) * 0.55,
                y + 0.31 + r * 0.46,
                i * 2 - 0.78 + t * 0.14,
                0.052,
                0.29 + 0.066 * sin(i * r + t),
                0.13,
                ['#b59371', '#47696b', '#e6d7c3', '#855041', '#dbc798'][(i + 10 + t + r) % 5],
              )
          }
        }
    }
    for (let j = 0; j < 56; j++) {
      const p = edge(j / 56, y - 0.88, 0.64)
      k.cyl(p.x, p.y, p.z, 0.081, 0.089, 0.052, 'light', 12)
      const q = edge(j / 56, y - 0.86, 3.9)
      k.cyl(q.x, q.y, q.z, 0.077, 0.077, 0.045, 'light', 12)
    }
    for (let i = 0; i < 4; i++) {
      const x = 11.8 - i * 7.8
      for (const s of [-1, 1]) {
        k.box(x, y - 0.39, s * 11.77, 1.6, 0.075, 0.09, '#47514e')
        if (y > rise) k.box(s * 19, y - 0.86, i * 6.2 - 9, 5, 0.04, 0.065, 'light', PI / 2)
      }
    }
    for (const s of [-1, 1]) {
      if (y === rise && s === 1) continue
      for (let i = -6; i <= 6; i++) {
        k.box(i * 2.8, y - 0.875, s * 17, 2.72, 0.045, 0.069, 'light')
        k.box(i * 2.8, y - 0.875, s * 20, 2.72, 0.045, 0.069, 'light')
      }
    }
  }
  for (const s of [-1, 1]) {
    for (const x of [-13, -5.6, 5.6, 13]) pillar(k, x, s * 13.22, 0.54)
    for (const z of [-9.3, -3.55, 3.55, 11]) pillar(k, 16 * s, z, 0.56)
  }
  // Fritted roof glazing, tapered clerestory and cross-braced skylight.
  k.box(0, 18.63, 0, 36, 0.1, 31, 'sky')
  for (const sign of [-1, 1]) {
    k.box(0, 17, 12.65 * sign, 32, 2.05, 0.12, 'sky')
    k.box(15.8 * sign, 17, 0, 0.14, 2.05, 30, 'sky')
    for (let n = -10; n <= 10; n++) k.box(n * 1.5, 17, 12.5 * sign, 0.087, 2.12, 0.18, trim)
    for (let n = -8; n <= 8; n++) k.box(15.6 * sign, 17, n * 1.5, 0.18, 2.12, 0.09, trim)
  }
  for (let i = -5; i <= 5; i++) {
    const x = i * 3
    for (const y of [16.3, 18.15]) k.box(x, y, 0, 0.23, 0.28, 26, '#c8d3d4')
    for (let j = -5; j < 5; j++) {
      const z = j * 2.52
      k.rod(x, 16.38, z, x, 18.24, z, 0.074, '#b4c1c3')
      k.rod(x, 16.38, z, x, 18.24, z + (j < 0 ? 2.52 : -2.52), 0.094, '#bccaca')
    }
  }
  for (let i = -12; i <= 12; i++) k.box(0, 18.4, i * 1.07, 32, 0.135, 0.086, trim)
  for (let i = -2; i <= 2; i++) k.box(0, 16.29, i * 5.75, 32, 0.33, 0.28, white)
}
function pillar(k: Kit, x: number, z: number, r: number) {
  k.cyl(x, 8.02, z, r, r, 16.15, '#95a4a5', 36)
  k.cyl(x, 0.07, z, r + 0.012, r + 0.012, 0.14, steel)
  for (let i = 0; i < 3; i++) k.cyl(x, 4.51 + i * rise, z, r + 0.015, r + 0.015, 0.1, '#708081')
  k.shadow(x, z, 4, 4, 0.5)
  k.block(x, z, r * 1.9, r * 1.9)
}

function stairs(k: Kit) {
  // An open helix with individual stone treads and laminated glass balustrades.
  const x = -10.35,
    z = -7.16,
    n = 36
  const arc = (i: number, r: number, y: number) =>
    new V(x + r * cos((i * tau) / n - PI * 0.5), y, z + r * sin((i * tau) / n - PI * 0.5))
  k.block(x, z, 7.45, 7.45)
  k.shadow(x, z, 11.8, 10.7, 0.44)
  for (let j = 0; j < 2; j++) {
    const h = rise * j
    const curve = (r: number, dy: number) => (t: number) => arc(t * n, r, h + t * rise + dy)
    for (const r of [1.81, 3.94]) {
      ribbon(k, curve(r, -0.58), curve(r, 0.32), white)
      ribbon(k, curve(r, 0.32), curve(r, 1.21), 'glass')
      for (const dy of [0.31, 0.89, 1.21])
        tube(
          k,
          Array.from({ length: 101 }, (_, i) => curve(r, dy)(i / 100)),
          dy === 1.21 ? 0.041 : 0.018,
        )
      for (let i = 0; i <= n; i += 2) {
        const p = arc(i, r, h + (rise * i) / n + 0.76)
        k.cyl(p.x, p.y, p.z, 0.024, 0.024, 0.9, steel, 8)
      }
    }
    ribbon(k, curve(1.81, -0.57), curve(3.94, -0.57), '#b0bab8')
    for (let i = 0; i < n; i++) {
      const y = h + (rise * (i + 1)) / n
      const pts = [arc(i, 1.84, y), arc(i, 3.91, y), arc(i + 1, 3.91, y), arc(i + 1, 1.84, y)]
      const s = new T.Shape(pts.map((p) => new T.Vector2(p.x, -p.z)))
      k.mesh(
        new T.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: false }).rotateX(-PI / 2),
        '#c9cdca',
        0,
        y - 0.18,
        0,
      )
      k.rod(pts[0].x, y, pts[0].z, pts[1].x, y, pts[1].z, 0.017, steel)
    }
    k.box(-10.42, h + rise - 0.29, -11.3, 3.64, 0.58, 4, white)
    for (const s of [-1, 1]) {
      const u = -10.42 + s * 1.82
      const length = s < 0 ? 1.91 : 2.78
      k.box(u, h + rise + 0.58, -9.3 - length / 2, 0.036, 1.16, length, 'glass')
      k.box(u, h + rise + 1.16, -9.3 - length / 2, 0.055, 0.055, length, steel)
      k.cyl(u, h + rise + 0.58, -9.3, 0.033, 0.033, 1.16, steel)
    }
  }
}
function surroundings(k: Kit) {
  for (const s of [-1, 1]) {
    k.box(23.5 * s, 2.3, 26, 17, 4.6, 0.2, white)
    k.box(s * 32, 10.35, 0, 0.15, 11.55, 52, white)
    k.box(0, 10.35, s * 26, 64, 11.55, 0.16, white)
    // Daylight and the white diagonal lattice visible in the reading rooms.
    const x = s * 31.91
    k.box(x, 2.3, 0, 0.09, 4.6, 52, 'sky')
    for (let j = -13; j < 13; j++) {
      const z = j * 2
      k.box(x - s * 0.08, 2.3, z, 0.13, 4.6, 0.08, trim)
      for (let i = 0; i < 2; i++) {
        const y = i * 2.23 + 0.09
        for (const t of [-1, 1]) {
          const a = z + 1,
            b = a + t
          k.rod(x - s * 0.062, y, a, x - s * 0.062, y + 1.1, b, 0.073, '#879497')
          k.rod(x - s * 0.062, y + 1.1, b, x - s * 0.062, y + 2.2, a, 0.073, '#879497')
          k.rod(x - s * 0.062, y + 0.54, a, x - s * 0.062, y + 1.1, a + 0.52 * t, 0.063, '#9aabaa')
        }
      }
    }
    k.box(x - s * 0.14, 2.42, 0, 0.12, 0.088, 52, '#9faba9')
    k.box(s * 24.5, 2.3, -15.28, 15.1, 4.6, 0.22, '#d8d3ca')
    k.box(s * 24.5, 2.3, 16.45, 15.1, 4.6, 0.22, white)
    k.block(s * 24.5, -15.28, 15.1, 0.22)
    k.block(s * 24.5, 16.45, 15.1, 0.22)
    k.box(s * 13.77, 2.3, -21.5, 0.24, 4.6, 9, '#d0c5b6')
    k.block(s * 13.77, -21.5, 0.24, 9)
    for (let j = 0; j < 5; j++) {
      k.box(s * (17.4 + j * 2.8), 2.3, 20, 0.062, 4.6, 7.16, '#d2cabb')
      k.box(s * (17.4 + j * 2.8), 2.3, -20, 0.062, 4.6, 9.9, '#d2cabb')
    }
    k.block(s * 24.5, 21.2, 14.7, 9.6)
    k.block(s * 24.5, -20.7, 15, 10.5)
    for (const z of [18, 22, -18, -22]) {
      k.box(s * 22, 4.54, z, 12, 0.06, 0.11, 'light')
    }
  }
  k.box(0, 2.3, -26, 64, 4.6, 0.22, '#ded8cc')
  k.box(-24.6, 2.32, -6.2, 14.9, 4.6, 0.15, '#e3ded6')
  k.block(-24.6, -6.2, 14.9, 0.15)
  k.box(-17.1, 2.3, -8.4, 0.27, 4.6, 9.7, '#d5d1c4')
  k.block(-17.1, -8.4, 0.27, 9.7)
  k.panel(-16.954, 2.22, -8, 7.4, 3.66, PI / 2, (c, w, h) => {
    const gradient = c.createLinearGradient(0, 0, w, h)
    gradient.addColorStop(0, '#0d326f')
    gradient.addColorStop(1, '#31b8d7')
    c.fillStyle = gradient
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 9; i++) {
      c.fillStyle = 'rgba(112,201,238,.3)'
      c.beginPath()
      for (let j = 0; j <= w; j += 4) c.lineTo(j, h * 0.65 + i * 24 + 37 * sin(j / 120 + i * 0.74))
      c.lineTo(w, h)
      c.lineTo(0, h)
      c.fill()
    }
    c.fillStyle = '#fff4c6'
    c.font = 'bold 57px sans-serif'
    c.textAlign = 'center'
    c.fillText('激发新程   开创未来', w / 2, h * 0.45)
  })
}

// Polished floor with a low-resolution planar reflection. The stone joints
// use world coordinates so they do not move with the camera.
function terrazzo(scene: T.Scene, k: Kit) {
  const slab = new T.Shape()
  slab.moveTo(-32, -26)
  slab.lineTo(32, -26)
  slab.lineTo(32, 26)
  slab.lineTo(-32, 26)
  slab.closePath()
  // The video shows glass-lined openings behind the exhibition panels.
  // Their lower walls give depth from the landing without opening another floor.
  for (const [x, z, rx, rz] of [
    [-9.55, 10, 3.12, 1.62],
    [9.55, 10, 3.12, 1.62],
    [10.1, -7.64, 2.97, 3.05],
  ]) {
    const loop =
      (y: number, extra = 0) =>
      (t: number) => {
        const a = t * tau
        const rounded = (v: number) => Math.sign(v) * Math.sqrt(Math.abs(v))
        return new V(x + (rx + extra) * rounded(cos(a)), y, z + (rz + extra) * rounded(sin(a)))
      }
    const shape = new T.CatmullRomCurve3(
      Array.from({ length: 48 }, (_, i) => loop(0)(i / 48)),
      true,
    )
    const p = (h: number) => (t: number) => shape.getPointAt(t).setY(h)
    const pts = shape.getSpacedPoints(96)
    slab.holes.push(new T.Path(pts.slice(0, -1).map((v) => new T.Vector2(v.x, -v.z))))
    ribbon(k, p(-3.65), p(0.13), '#92a5a3', 96)
    ribbon(k, p(0.135), p(1.09), 'glass', 96)
    for (const h of [0.14, 1.1])
      tube(
        k,
        pts.map((v) => v.clone().setY(h)),
        0.047,
      )
    for (let j = 0; j < 16; j++) {
      const u = p(0.62)(j / 16)
      k.cyl(u.x, 0.62, u.z, 0.021, 0.021, 1.02, steel, 8)
      const a = pts[j * 6],
        b = pts[(j + 1) * 6]
      k.rod(a.x, -0.43, a.z, b.x, -0.43, b.z, 0.028, 'light')
    }
    k.box(x, -3.68, z, rx * 2.3, 0.12, rz * 2.3, '#405852')
    k.block(x, z, rx * 2 + 0.09, rz * 2 + 0.09)
  }
  const shader = {
    uniforms: { tDiffuse: { value: null }, color: { value: null }, textureMatrix: { value: null } },
    vertexShader: `
      varying vec4 projected;
      varying vec3 world;
      uniform mat4 textureMatrix;
      void main(){
        projected=textureMatrix*vec4(position,1.);
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      varying vec4 projected;
      varying vec3 world;
      void main(){
        vec2 p=world.xz;
        vec2 st=projected.xy/projected.w;
        vec2 uv=p/1.6;
        float noise=fract(sin(dot(floor(p*83.),vec2(21.22,14.1)))*8312.);
        float f=1.-abs(normalize(cameraPosition-world).y);
        float dist=length(cameraPosition-world);
        vec2 fuzz=vec2(.0028,.009)*clamp(dist*.08,.25,1.);
        st+=fuzz*(noise-.5)*.6;
        vec3 mirror=vec3(0.);
        for(int j=-2;j<=2;j++){
          vec2 offset=vec2(sin(float(j)*3.8),float(j))*fuzz;
          mirror+=texture2D(tDiffuse,st+offset).rgb*.2;
        }
        vec2 g=abs(fract(uv-.5)-.5)/max(fwidth(uv),vec2(.001));
        float grout=1.-smoothstep(.0,.6,min(g.x,g.y));
        float lit=1.-smoothstep(.55,1.24,length(p/vec2(16.,14.)));
        float nearWindow=smoothstep(23.,32.,abs(p.x));
        vec3 stone=mix(vec3(.42,.365,.33),vec3(.68,.60,.52),lit+.27*nearWindow);
        stone*=1.-.085*grout+.018*(noise-.5);
        stone*=1.-.23*smoothstep(30.8,32.,abs(p.x));
        gl_FragColor=vec4(mix(stone,min(mirror,vec3(2.8)),.125+.25*f*f),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }
  const ground = new Reflector(new T.ShapeGeometry(slab), {
    shader,
    textureWidth: 448,
    textureHeight: 352,
    multisample: 0,
    clipBias: 0.0002,
  })
  ground.rotation.x = -PI / 2
  scene.add(ground)
  return ground
}
function flag(k: Kit) {
  const z = -11.27
  const q = k.panel(0, 6.82, z, 5.7, 3.8, 0, (c, w) => {
    c.scale(w / 30, w / 30)
    c.fillStyle = '#e22322'
    c.fillRect(0, 0, 30, 20)
    c.fillStyle = '#ffdb54'
    for (const [x, y, r] of [
      [5, 5, 3],
      [10, 2, 1],
      [12, 4, 1],
      [12, 7, 1],
      [10, 9, 1],
    ]) {
      c.beginPath()
      for (let j = 0; j < 10; j++) {
        const a = (r === 3 ? -PI / 2 : Math.atan2(5 - y, 5 - x)) + (j * PI) / 5
        const d = j % 2 ? r * 0.382 : r
        c.lineTo(x + d * cos(a), y + d * sin(a))
      }
      c.closePath()
      c.fill()
    }
    const g = c.createLinearGradient(0, 0, 30, 0)
    for (let i = 0; i <= 36; i++)
      g.addColorStop(i / 36, 'rgba(90,4,6,' + (0.09 + 0.085 * sin(i * 1.47)) + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 30, 20)
  })
  q.geometry.dispose()
  q.geometry = new T.PlaneGeometry(5.7, 3.8, 60, 8)
  const v = q.geometry.attributes.position
  for (let i = 0; i < v.count; i++) v.setZ(i, 0.025 * sin(v.getX(i) * 8 + v.getY(i) * 0.4))
  k.rod(-3, 8.76, z, 3, 8.76, z, 0.04, steel)
  for (const s of [-1, 1]) k.rod(s * 2.78, 8.76, z, s * 2.78, 10.45, z, 0.012, steel)
}
function serviceDesk(k: Kit) {
  k.block(0, -8.25, 8.3, 1.75)
  k.shadow(0, -8.25, 10, 3.3, 0.58)
  for (const [y, h, d, m] of [
    [0.09, 0.18, 1.55, trim],
    [0.61, 1, 1.66, white],
    [1.14, 0.09, 1.72, '#faf6ee'],
  ] as const) {
    k.box(0, y, -8.25, 6.72, h, d, m)
    for (const x of [-3.36, 3.36]) k.cyl(x, y, -8.25, d / 2, d / 2, h, m, 32)
  }
  k.label('图书馆总服务台', 0, 0.69, -7.414, 3.1, 0.47, 'transparent', '#624e3c')
  k.label('I N F O R M A T I O N', 0, 0.36, -7.411, 2.3, 0.18, 'transparent', '#705f50')
  for (const x of [-2.4, 0.1, 2.44]) {
    k.box(x, 1.42, -8.3, 0.063, 0.48, 0.06, trim)
    k.box(x, 1.54, -8.32, 0.61, 0.36, 0.05, '#30383a')
    k.box(x, 1.2, -8.21, 0.27, 0.035, 0.22, trim)
    k.box(x + 0.54, 1.34, -7.88, 0.22, 0.31, 0.01, '#a44530')
  }
  for (const x of [-4.93, 4.93]) k.plant(x, -7.83, 1.36)
  for (const x of [-4.15, 3.88])
    for (const z of [-2.75, 2.13]) {
      k.block(x, z, 3, 2.12)
      k.shadow(x, z, 4.5, 2.73, 0.42)
      k.box(x, 0.77, z, 2.7, 0.084, 1.14, 'oak')
      for (const side of [-1, 1])
        for (const s of [-1, 1]) {
          k.box(x + side * 1.23, 0.38, z + s * 0.43, 0.095, 0.76, 0.095, 'walnut')
          const a = x + side * 0.72,
            b = z + s * 0.83
          k.box(a, 0.47, b, 0.5, 0.055, 0.46, 'walnut')
          k.box(a, 0.81, b + s * 0.205, 0.52, 0.21, 0.06, 'walnut')
          for (const l of [-1, 1])
            for (const t of [-1, 1]) {
              const h = t === s ? 0.79 : 0.46
              k.box(a + l * 0.205, h / 2, b + 0.184 * t, 0.04, h, 0.045, 'walnut')
            }
          k.box(
            a,
            0.838,
            z + s * 0.31,
            0.295,
            0.045,
            0.205,
            side * s === 1 ? '#5c817b' : '#ab5538',
            0.1 * side,
          )
          k.box(a, 0.87, z + s * 0.31, 0.28, 0.02, 0.19, '#fff6e0', 0.1 * side)
        }
      k.box(x, 0.99, z, 0.66, 0.36, 0.038, '#734b38')
      k.label('新 书 推 荐', x, 0.99, z + 0.022, 0.64, 0.27, '#734b38', '#ffefd6')
    }
  // Curved upholstered reading benches and low display shelves.
  for (const s of [-1, 1]) {
    const x = s * 9.15,
      z = 4.9
    k.shadow(x, z, 5.2, 5.1, 0.39)
    k.block(x, z, 3.6, 3.55)
    for (let j = 0; j < 16; j++) {
      const a = (tau * j) / 16,
        u = x + 1.39 * sin(a),
        v = z + 1.39 * cos(a)
      k.box(u, 0.215, v, 0.53, 0.36, 0.74, '#a34c38', a)
      k.box(u, 0.433, v, 0.535, 0.12, 0.75, '#bb614c', a)
      k.box(x + 1.1 * sin(a), 0.68, z + 1.1 * cos(a), 0.42, 0.49, 0.14, '#b65241', a)
    }
    k.cyl(x, 0.29, z, 0.88, 0.81, 0.55, 'walnut')
    k.plant(x, z, 2.25)
    const b = s * 10.15
    k.block(b, 0.41, 3.2, 0.77)
    k.shadow(b, 0.41, 4, 1.4, 0.52)
    for (const j of [-1, 0, 1]) k.box(b + j * 1.55, 0.62, 0.41, 0.07, 1.25, 0.66, 'oak')
    for (let i = 0; i < 4; i++) {
      k.box(b, 0.08 + i * 0.38, 0.41, 3.17, 0.058, 0.65, 'oak')
      if (i < 3)
        for (let a = 0; a < 16; a++) {
          k.box(
            b + (a - 7.5) * 0.19,
            0.26 + i * 0.38,
            0.58,
            0.163,
            0.272,
            0.082,
            ['#eee1d3', '#ab544d', '#56818b', '#f7ede5'][(i + a) % 4],
          )
        }
    }
  }
}
export function buildInterior(scene: T.Scene) {
  const k = new Kit(scene)
  scene.background = new T.Color('#e5eeef')
  const ground = terrazzo(scene, k)
  scene.add(new T.HemisphereLight(0xfffafa, 0xc3b8ae, 1.26))
  const windowLight = new T.DirectionalLight(0xfff6e7, 1.47)
  windowLight.position.set(6, 16, 9)
  scene.add(windowLight)
  for (const [x, y, z, intensity, d] of [
    [0, 12, 0, 230, 26],
    [-24, 4, 7, 18, 16],
    [24, 4, 0, 18, 16],
    [0, 4, -19.4, 19, 15],
    [0, 4, 21, 15, 12],
  ]) {
    const light = new T.PointLight(0xfff6ec, intensity, d)
    light.position.set(x, y, z)
    scene.add(light)
  }
  surroundings(k)
  atrium(k)
  stairs(k)
  flag(k)
  serviceDesk(k)
  buildFoyer(k)
  buildWings(k)
  k.finish()
  return { blocks: k.blocks, ground }
}
