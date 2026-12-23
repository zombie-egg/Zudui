import * as THREE from 'three'
import type { Kit } from './kit'

export const wingViews = {
  reading: { eye: [-17.25, 1.65, 6.75], target: [-25, 1.42, 7.8], fov: 66 },
  cafe: { eye: [-0.45, 1.64, -15.25], target: [0.4, 1.33, -23], fov: 66 },
  loan: { eye: [17.15, 1.65, -0.4], target: [25, 1.38, 0.18], fov: 66 },
} as const

const { PI, sin, cos, abs } = Math
const half = PI / 2
const cream = '#ede8df',
  ivory = '#f2eee5',
  graphite = '#252826',
  bronze = '#b18955'
const palette = [
  '#ede8dd',
  '#af5037',
  '#ebe5d2',
  '#344c64',
  '#aad0c4',
  '#4a6266',
  '#cbb194',
  '#839798',
  '#a62e31',
  '#f8f3ed',
  '#315b70',
  '#bfa072',
  '#637a8d',
  '#353a40',
  '#e0d1bc',
  '#f2f3e7',
  '#b27052',
  '#d5c2bb',
]

// The front of each room faces the atrium. Furniture also uses local +Z
// as its front so the same end panel, chair or screen works on either wing.
class Frame {
  private c: number
  private s: number

  constructor(
    readonly k: Kit,
    readonly x: number,
    readonly z: number,
    readonly yaw = 0,
  ) {
    this.c = cos(yaw)
    this.s = sin(yaw)
  }

  private X(x: number, z: number) {
    return this.x + x * this.c + z * this.s
  }
  private Z(x: number, z: number) {
    return this.z + z * this.c - x * this.s
  }

  at(x: number, z: number, yaw = 0) {
    return new Frame(this.k, this.X(x, z), this.Z(x, z), this.yaw + yaw)
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, m: string, yaw = 0) {
    this.k.box(this.X(x, z), y, this.Z(x, z), w, h, d, m, this.yaw + yaw)
  }

  cylinder(x: number, y: number, z: number, r1: number, r2: number, h: number, m: string, n = 16) {
    this.k.cyl(this.X(x, z), y, this.Z(x, z), r1, r2, h, m, n)
  }

  cushion(x: number, y: number, z: number, w: number, h: number, d: number, m: string, yaw = 0) {
    this.k.ball(this.X(x, z), y, this.Z(x, z), w, h, d, m, this.yaw + yaw)
  }

  rod(x: number, y: number, z: number, u: number, v: number, t: number, r: number, m: string) {
    this.k.rod(this.X(x, z), y, this.Z(x, z), this.X(u, t), v, this.Z(u, t), r, m)
  }

  sign(text: string, x: number, y: number, z: number, w: number, h: number, bg: string, ink: string) {
    this.k.label(text, this.X(x, z), y, this.Z(x, z), w, h, bg, ink, this.yaw)
  }

  mesh(g: THREE.BufferGeometry, m: string, x = 0, y = 0, z = 0) {
    this.k.mesh(g, m, this.X(x, z), y, this.Z(x, z), this.yaw)
  }

  base(w: number, d: number, opacity = 0.35) {
    const width = abs(this.c) * w + abs(this.s) * d
    const depth = abs(this.s) * w + abs(this.c) * d
    this.k.shadow(this.x, this.z, width * 1.28, depth * 1.32, opacity)
    this.k.block(this.x, this.z, width, depth)
  }

  plant(x: number, z: number, h: number) {
    const pot = this.at(x, z)
    pot.base(0.4, 0.4)
    this.k.plant(pot.x, pot.z, h)
  }
}

function column(f: Frame, finish = cream) {
  f.base(0.75, 0.75)
  f.cylinder(0, 2.3, 0, 0.4, 0.4, 4.6, finish, 32)
  f.cylinder(0, 0.045, 0, 0.407, 0.407, 0.09, 'steel', 32)
}

function wayfinding(f: Frame, letter: string, name: string, color: string, y = 3.1) {
  for (const x of [-0.88, 0.88]) f.rod(x, y, 0, x, 4.55, 0, 0.012, 'steel')
  f.box(0, y, 0, 2.32, 0.35, 0.085, '#e5c999')
  f.box(-0.87, y, 0, 0.44, 0.42, 0.102, color)
  f.sign(letter, -0.87, y, 0.054, 0.31, 0.32, 'transparent', ivory)
  f.sign(name, 0.22, y, 0.046, 1.55, 0.235, 'transparent', '#493526')
}

// Two ceiling treatments seen in the footage: exposed ducts over the reading
// tables and dark acoustic fins over the loan stations and the café.
function ceiling(f: Frame, w: number, depth: number, acoustic?: string) {
  const bays = Math.round(w / 3.85)
  const spacing = w / bays
  if (acoustic) {
    f.box(0, 4.17, 0, w, 0.1, depth, acoustic)
    for (let x = -w / 2 + 0.05; x < w / 2; x += 0.13) f.box(x, 4.03, 0, 0.049, 0.2, depth, acoustic)
  } else {
    for (let j = 0; j < bays; j++) {
      const x = (j + 0.5) * spacing - w / 2
      f.box(x, 4.26, 0, 0.71, 0.32, depth, '#c5c3ba')
      f.box(x - 1.56, 4.31, 0, 0.24, 0.43, depth, ivory)
      f.rod(x + 0.6, 4.21, -depth / 2, x + 0.6, 4.21, depth / 2, 0.068, '#b1aea2')
      for (let z = -depth / 2 + 1.2; z < depth / 2; z += 2.3) {
        f.box(x, 4.08, z, 0.76, 0.05, 0.54, '#dad7cc')
        f.box(x, 4.047, z, 0.63, 0.018, 0.41, '#605f5b')
        for (let a = -3; a <= 3; a++) f.box(x + a * 0.08, 4.024, z, 0.033, 0.039, 0.42, cream)
      }
    }
  }
  const n = Math.round(depth / 1.95)
  const y = acoustic ? 3.87 : 3.69
  for (let j = 0; j < bays; j++) {
    const x = (j + 0.5) * spacing - w / 2
    for (let i = 0; i < n; i++) {
      const z = ((i + 0.5) * depth) / n - depth / 2
      if (!acoustic) for (const dx of [-1.05, 1.05]) f.rod(x + dx, y, z, x + dx, 4.55, z, 0.006, '#827f78')
      f.box(x, y + 0.05, z, spacing * 0.77, 0.095, 0.132, acoustic || '#cbc9c3')
      f.box(x, y, z, spacing * 0.75, 0.036, 0.106, 'light')
    }
  }
}

function mug(f: Frame, y: number, m = ivory) {
  f.cylinder(0, y + 0.054, 0, 0.045, 0.036, 0.108, m)
  f.cylinder(0, y + 0.108, 0, 0.039, 0.039, 0.002, '#513428')
  f.mesh(new THREE.TorusGeometry(0.031, 0.006, 5, 12), m, 0.047, y + 0.06)
}

function openBook(f: Frame, y: number) {
  f.box(0, y + 0.007, 0, 0.384, 0.014, 0.25, '#4a6063')
  for (const s of [-1, 1]) {
    f.box(0.095 * s, y + 0.022, 0, 0.184, 0.021, 0.24, '#fff6de')
    for (let j = 0; j < 12; j++)
      f.box(0.095 * s, y + 0.033, 0.075 - j * 0.014, j % 4 ? 0.137 : 0.102, 0.001, 0.003, '#a49580')
  }
}

function chair(f: Frame, fabric: string) {
  // Splayed legs, padded seat and curved wrap-around wooden back.
  for (const x of [-1, 1])
    for (const z of [-1, 1]) f.rod(x * 0.216, 0.014, z * 0.21, x * 0.166, 0.425, z * 0.156, 0.018, 'walnut')
  f.cylinder(0, 0.401, 0, 0.223, 0.213, 0.048, 'walnut')
  f.cushion(0, 0.448, 0.008, 0.238, 0.051, 0.232, fabric)
  for (const s of [-1, 1]) f.rod(0.192 * s, 0.406, -0.121, 0.187 * s, 0.756, -0.16, 0.017, 'walnut')
  for (let j = -4; j <= 4; j++) {
    const t = j * 0.27
    f.box(0.249 * sin(t), 0.741, -0.243 * cos(t), 0.074, 0.15, 0.028, 'walnut', -t)
    f.box(0.232 * sin(t), 0.746, -0.225 * cos(t), 0.067, 0.116, 0.028, fabric, -t)
  }
}

// The upholstery bends continuously from armrest to headrest. Top and bottom
// rings share the same profile so the silhouette also reads from the back.
function lounge(f: Frame, leather = '#8e4830') {
  f.base(0.72, 0.7)
  f.cylinder(0, 0.21, 0, 0.051, 0.03, 0.31, graphite)
  for (let j = 0; j < 5; j++) {
    const t = (2 * PI * j) / 5
    f.rod(0, 0.108, 0, 0.391 * cos(t), 0.02, 0.391 * sin(t), 0.021, graphite)
  }
  const p: number[] = [],
    index: number[] = [],
    uv: number[] = []
  const ring = 10
  for (let j = 0; j <= 22; j++) {
    const t = (j - 11) * 0.194
    const v = (1 + cos(t)) / 2
    const lift = 0.14 + 0.59 * v ** 3
    for (let r = 0; r < ring; r++) {
      const a = (2 * PI * r) / ring
      const h = ((1 + sin(a)) / 2) ** 0.64
      const radius = (0.367 + 0.079 * h + 0.068 * cos(a)) * (1 - 0.17 * (1 - v) ** 3)
      p.push(radius * sin(t), 0.343 + lift * h, -radius * cos(t) - 0.105 * h * v)
      uv.push(j / 22, r / ring)
      if (j) {
        const i = (j - 1) * ring + r
        const k = (j - 1) * ring + ((r + 1) % ring)
        index.push(i, k, i + ring, i + ring, k, k + ring)
      }
    }
  }
  for (let i = 1; i < ring - 1; i++) index.push(0, i, i + 1, 220, 221 + i, 220 + i)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  f.mesh(g, leather)
  f.cushion(0, 0.376, 0.013, 0.407, 0.122, 0.423, leather)
  f.cushion(0, 0.449, 0.066, 0.372, 0.083, 0.382, '#ac6041')
  f.cushion(0, 0.756, -0.337, 0.325, 0.326, 0.131, leather)
  f.cushion(0, 0.95, -0.4, 0.312, 0.135, 0.127, leather)
}

function study(f: Frame, computers = false) {
  f.base(2.82, 2.03, 0.26)
  f.box(0, 0.738, 0, 2.86, 0.063, 1.27, 'walnut')
  f.box(0, 0.516, 0, 2.69, 0.29, 0.047, 'oak')
  for (const s of [-1, 1]) {
    const x = 1.339 * s
    for (const z of [-0.549, 0.549]) f.box(x, 0.361, z, 0.069, 0.708, 0.067, 'walnut')
    for (const y of [0.045, 0.682]) f.box(x, y, 0, 0.069, 0.067, 1.155, 'walnut')
    for (let j = -2; j < 3; j++) f.box(x, 0.372, 0.067 * j, 0.033, 0.626, 0.033, 'walnut')
    f.box(s * 0.61, 0.771, 0, 0.182, 0.005, 0.094, 'steel')
    for (const j of [-1, 0, 1])
      chair(
        f.at(j * 0.849, s * (0.844 + j * 0.047), s > 0 ? PI + j * 0.13 : 0),
        computers ? '#384850' : '#7b8171',
      )
    if (computers)
      for (const i of [-1, 0, 1]) {
        const screen = f.at(i * 0.885, s * 0.129, s > 0 ? 0 : PI)
        screen.box(0, 0.786, 0, 0.262, 0.027, 0.186, graphite)
        screen.box(0, 0.92, 0, 0.062, 0.29, 0.045, graphite)
        screen.box(0, 1.116, 0, 0.568, 0.351, 0.06, graphite)
        screen.box(0, 1.116, 0.031, 0.542, 0.317, 0.004, '#24343b')
        screen.box(0, 0.786, 0.277, 0.38, 0.026, 0.139, graphite)
        screen.cushion(0.263, 0.789, 0.274, 0.035, 0.02, 0.057, graphite)
      }
  }
  if (!computers) {
    openBook(f.at(-0.76, 0.338, 0.124), 0.77)
    mug(f.at(-0.42, 0.22), 0.77)
    f.box(0.64, 0.789, -0.31, 0.312, 0.038, 0.214, '#6e9399', 0.21)
  }
}

function booth(f: Frame) {
  f.base(1.99, 2.166)
  for (const s of [-1, 1]) {
    const side = f.at(0, s * 0.773, s > 0 ? PI : 0)
    for (const x of [-0.885, 0.885])
      for (const z of [-0.235, 0.235]) side.box(x, 0.128, z, 0.034, 0.246, 0.039, graphite)
    side.box(0, 0.255, 0, 2, 0.231, 0.675, '#8d3627')
    side.box(0, 0.666, -0.301, 2, 1.051, 0.116, '#ab4333')
    for (const i of [-1, 1]) {
      side.box(i * 0.946, 0.664, 0, 0.113, 1.056, 0.69, '#ad4535')
      side.box(i * 0.446, 0.397, 0.04, 0.884, 0.128, 0.603, '#bd5541')
      side.box(i * 0.446, 0.658, -0.183, 0.883, 0.407, 0.148, '#b14a38')
      side.box(i * 0.52, 0.367, 0.77, 0.077, 0.736, 0.071, cream)
    }
  }
  f.box(0, 0.732, 0, 1.48, 0.054, 0.73, ivory)
  mug(f.at(0.37, -0.16), 0.76, '#739791')
  openBook(f.at(-0.24, 0.126, -0.15), 0.76)
}

function magazines(f: Frame, seed: number) {
  f.base(3.16, 0.68)
  f.box(0, 1.081, 0, 3.1, 2.11, 0.098, '#615b50')
  f.box(0, 0.061, 0, 3.17, 0.122, 0.684, 'oak')
  f.box(0, 2.14, 0, 3.17, 0.045, 0.684, 'wood')
  for (const s of [-1, 1]) {
    f.box(1.55 * s, 1.103, 0, 0.069, 2.08, 0.68, 'wood')
    f.box(0.508 * s, 1.103, 0, 0.036, 2.061, 0.645, '#a7a497')
  }
  for (const side of [f, f.at(0, 0, PI)]) {
    for (let i = 0; i < 5; i++) {
      const y = 0.145 + i * 0.391
      side.box(0, y, 0.181, 3.063, 0.041, 0.306, '#989b90')
      side.box(0, y + 0.045, 0.325, 3.063, 0.041, 0.018, '#ccccbf')
      side.box(0, y + 0.196, 0.058, 3.021, 0.334, 0.024, '#8f968f')
      for (let j = -1; j <= 1; j++)
        for (let t = -1; t <= 1; t++) {
          const x = j * 1.018 + t * 0.299
          const id = ++seed * 127 + i * 223 + j * 13
          if (id % 17 === 0) continue
          const h = 0.266 + (id % 5) * 0.012
          const ink = id % 3 === 0 ? '#efcf97' : ivory
          side.mesh(
            new THREE.BoxGeometry(0.245, h, 0.032).rotateX(-0.36),
            palette[id % palette.length],
            x,
            y + h / 2 + 0.02,
            0.213,
          )
          // Cover mastheads, an image field, and short lines of reverse type.
          side.box(x, y + h * 0.86, 0.203, 0.203, 0.035, 0.009, ink)
          side.box(x - 0.044, y + h * 0.758, 0.215, 0.112, 0.009, 0.009, ink)
          side.mesh(
            new THREE.BoxGeometry(0.191, h * 0.432, 0.006).rotateX(-0.36),
            palette[(id + 7) % palette.length],
            x,
            y + h * 0.476,
            0.245,
          )
          side.box(x + 0.047, y + 0.088, 0.271, 0.106, 0.011, 0.008, ink)
        }
    }
  }
}

function redScreen(f: Frame) {
  f.base(4.9, 0.145)
  f.box(0, 1.76, 0, 4.9, 3.52, 0.145, 'steel')
  f.box(0, 1.808, 0, 4.84, 3.367, 0.158, '#bd1020')
  for (let i = 0; i < 9; i++)
    f.mesh(
      new THREE.BoxGeometry(0.134, 3.394, 0.023).rotateZ(-0.287),
      '#cf3033',
      -1.37 + 0.165 * i,
      1.825,
      0.082,
    )
  f.box(-0.81, 1.901, 0.118, 2.73, 0.916, 0.081, '#95232a')
  f.box(-0.81, 1.92, 0.163, 2.657, 0.831, 0.029, '#f6e7d7')
  f.sign('党 建 书 房', -0.81, 2.014, 0.182, 2.334, 0.483, '#9d2532', ivory)
  f.sign('阅读 · 分享 · 成长', -0.81, 1.656, 0.182, 1.51, 0.137, 'transparent', '#983532')
  for (const [i, line] of ['博览群书', '持之以恒', '圆中国梦'].entries())
    f.sign(line, 1.467, 2.251 - 0.376 * i, 0.085, 1.144, 0.252, 'transparent', '#fff3d8')
}

function roundDisplay(f: Frame) {
  f.base(2.55, 2.55)
  f.cylinder(0, 0.532, 0, 0.879, 0.879, 1.054, 'oak', 40)
  for (const y of [0.112, 0.557, 1.013]) f.cylinder(0, y, 0, 1.296, 1.296, 0.052, 'wood', 48)
  for (let i = 0; i < 12; i++) {
    const t = (i * PI) / 6
    const rad = f.at(0, 0, t)
    rad.box(0, 0.557, 1.058, 0.033, 0.89, 0.362, 'wood')
    for (const j of [-1, 1])
      for (const r of [0, 1]) {
        const b = rad.at(0, 0, j * 0.125 + PI / 12)
        const color = palette[(i * 5 + 2 * j + 3 * r + 4) % palette.length]
        b.box(0, 0.318 + r * 0.445, 1.176, 0.232, 0.325, 0.045, color)
        b.box(0, 0.417 + r * 0.445, 1.201, 0.167, 0.046, 0.005, ivory)
        b.box(0, 0.292 + r * 0.445, 1.201, 0.175, 0.136, 0.004, '#ac5544')
      }
  }
  for (const [i, r] of [1.054, 0.706, 0.421].entries()) {
    const y = 3.34 - i * 0.212
    for (let j = 0; j < 3; j++) {
      const a = (j * PI * 2) / 3
      f.rod(r * sin(a), y, r * cos(a), r * sin(a), 4.49, r * cos(a), 0.006, '#6e6a63')
    }
    f.mesh(new THREE.TorusGeometry(r, 0.039, 7, 48).rotateX(half), bronze, 0, y)
    f.mesh(new THREE.TorusGeometry(r, 0.027, 7, 48).rotateX(half), 'light', 0, y - 0.035)
  }
}

function reading(f: Frame) {
  ceiling(f.at(0, 0.5), 18.81, 14.75)
  wayfinding(f.at(0, 6.78), 'B', '报刊阅览区', '#29694e')
  redScreen(f.at(-4.356, 3.71))
  roundDisplay(f.at(-5.12, 5.911))
  column(f.at(-8.571, 5.61), '#823332')
  f.plant(-7.86, 5.258, 1.78)
  f.plant(-1.903, 4.179, 1.51)
  for (const x of [2.68, 5.27, 7.86]) magazines(f.at(x, 0.744, -half), Math.floor(x * 31))
  study(f.at(-7.741, 0.235, half))
  for (const x of [1.11, 6.119]) study(f.at(x, -5.385))
  booth(f.at(-7.566, -4.842))
  booth(f.at(-3.583, -4.842))
  column(f.at(-1.416, -5.65))
  for (const [x, z, angle] of [
    [-4.873, -1.46, 0.51],
    [-3.516, -1.631, -0.26],
    [-4.672, 0.692, 2.61],
    [-3.127, 0.688, -2.682],
    [-1.739, 1.7, -0.357],
    [0.676, 1.77, -1.044],
    [-1.641, -0.588, 0.601],
    [0.707, -0.729, -0.615],
  ])
    lounge(f.at(x, z, angle))
  for (const [x, z] of [
    [-3.964, -0.452],
    [-0.48, 0.51],
  ]) {
    const table = f.at(x, z)
    table.base(0.607, 0.607)
    table.cylinder(0, 0.032, 0, 0.233, 0.281, 0.056, graphite)
    table.cylinder(0, 0.257, 0, 0.024, 0.028, 0.475, graphite)
    table.cylinder(0, 0.479, 0, 0.347, 0.347, 0.039, 'walnut', 24)
    mug(table.at(0.168, -0.101), 0.499)
  }
  // Clear passage from the entrance to the periodicals along the oak wall.
  const wall = f.at(6.235, 5.458)
  wall.base(6.301, 0.304)
  wall.box(0, 2.29, 0, 6.3, 4.58, 0.277, 'oak')
  wall.box(0, 0.069, 0, 6.31, 0.139, 0.308, 'steel')
  for (let i = -3; i <= 3; i++) wall.box(0.88 * i, 2.344, 0, 0.008, 4.407, 0.28, '#7c5440')
  for (const x of [-1.893, 1.901]) {
    wall.box(x, 1.204, 0, 1.093, 2.408, 0.368, '#344645')
    wall.box(x, 1.164, 0, 1.021, 2.326, 0.376, '#546964')
    wall.box(x + 0.343, 1.004, 0, 0.158, 0.04, 0.443, 'steel')
  }
  wall.sign('B   报刊阅览区', -0.008, 1.857, 0.145, 2.075, 0.293, 'transparent', '#f5e2c8')
  wall.plant(-2.782, 0.693, 1.939)
  wall.plant(2.706, -0.753, 1.678)
}

function lcd(f: Frame, y: number, width: number, height: number) {
  f.box(0, y, 0, width, height, 0.055, '#151b23')
  f.box(0, y, 0.031, width * 0.925, height * 0.91, 0.008, '#d5eafa')
  f.box(0, y + height * 0.378, 0.036, width * 0.921, height * 0.144, 0.006, '#3c88b8')
  for (const [i, color] of ['#497eb7', '#50aa99', '#eea552', '#4981a1'].entries()) {
    const x = (i - 1.5) * width * 0.188
    f.cushion(x, y + height * 0.038, 0.042, width * 0.065, width * 0.065, 0.004, color)
    f.box(x, y - height * 0.176, 0.041, width * 0.122, 0.013, 0.005, '#6695b3')
  }
  f.box(0, y - height * 0.4, 0.038, width * 0.922, height * 0.101, 0.005, '#99c6dc')
}

function returnWall(f: Frame) {
  f.base(5.427, 0.188)
  f.box(0, 1.213, 0, 5.427, 2.421, 0.179, '#0b2e51')
  f.box(0, 0.056, 0, 5.449, 0.112, 0.197, 'steel')
  f.sign('自 助 借 还', 0, 1.936, 0.094, 1.439, 0.238, 'transparent', ivory)
  for (const s of [-1, 1]) {
    const terminal = f.at(s * 1.563, 0.535)
    terminal.base(0.931, 0.89)
    terminal.box(0, 0.015, 0, 0.903, 0.03, 0.892, graphite)
    terminal.box(0, 0.739, -0.217, 0.661, 1.477, 0.181, '#333d44')
    terminal.box(0.321, 0.897, -0.068, 0.244, 1.772, 0.356, ivory)
    terminal.box(0, 0.901, 0, 0.935, 0.068, 0.734, cream)
    terminal.box(0, 0.941, 0, 0.951, 0.032, 0.744, '#15212b')
    terminal.box(0, 0.958, 0.111, 0.397, 0.003, 0.244, '#89b3b3')
    terminal.box(0, 0.961, 0.111, 0.383, 0.003, 0.23, graphite)
    terminal.box(-0.077, 1.512, -0.054, 0.476, 0.734, 0.087, ivory)
    lcd(terminal.at(-0.077, 0.005), 1.511, 0.451, 0.706)
    for (let i = 0; i < 4; i++)
      terminal.box(0.32, 1.206 + i * 0.143, 0.112, 0.12, i === 0 ? 0.152 : 0.042, 0.018, graphite)
    terminal.box(0.32, 1.463, 0.123, 0.074, 0.01, 0.007, '#51d8ba')
    const cart = f.at(s * 0.474, 0.535)
    cart.base(0.825, 0.791)
    for (const x of [-0.323, 0.323])
      for (const z of [-0.314, 0.314]) {
        cart.cushion(x, 0.057, z, 0.037, 0.056, 0.055, '#42454a')
        cart.box(x, 0.099, z, 0.049, 0.059, 0.032, 'steel')
      }
    cart.box(0, 0.512, 0, 0.818, 0.787, 0.783, cream)
    cart.box(0, 0.912, 0, 0.784, 0.025, 0.742, 'steel')
    cart.box(0, 0.928, 0, 0.668, 0.013, 0.531, '#626c71')
    for (const x of [-0.38, 0.38]) cart.box(x, 0.936, 0, 0.072, 0.07, 0.788, graphite)
    cart.sign('还书箱', 0, 0.558, 0.395, 0.363, 0.135, graphite, ivory)
  }
  f.plant(-2.364, 0.622, 1.557)
}

function searchDesk(f: Frame) {
  f.base(1.513, 0.838)
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      f.cushion(s * 0.662, 0.054, t * 0.311, 0.035, 0.051, 0.049, '#343b40')
      f.box(s * 0.662, 0.561, t * 0.311, 0.059, 0.961, 0.058, ivory)
    }
    f.box(s * 0.726, 1.244, -0.103, 0.046, 0.633, 0.551, '#a6ab69')
  }
  f.box(0, 0.772, -0.27, 1.432, 0.56, 0.047, '#818e5b')
  f.box(0, 1.034, 0, 1.538, 0.058, 0.844, 'wood')
  f.box(0, 1.276, -0.217, 1.451, 0.563, 0.089, '#a7ae76')
  f.box(0, 1.337, -0.112, 0.865, 0.507, 0.102, ivory)
  lcd(f.at(0, -0.049), 1.346, 0.837, 0.467)
  f.box(0, 1.086, 0.191, 0.476, 0.044, 0.174, '#545653')
  f.cushion(0.38, 1.093, 0.183, 0.044, 0.026, 0.065, '#404743')
}

// Stagger individual volumes in small groups with occasional empty returns.
// Spine bands and call-number stickers stay aligned across adjacent volumes.
function books(f: Frame, y: number, z: number, length: number, seed: number) {
  let x = -length / 2
  for (let i = 0; x < length / 2 - 0.058; i++) {
    const n = Math.floor(abs(sin(3.23 * seed + i * 17.95)) * 45749)
    const w = 0.026 + (n % 28) * 0.001
    const h = 0.19 + (n % 97) * 0.001
    const d = 0.143 + (n % 47) * 0.001
    const c = x + w / 2
    f.box(c, y + h / 2, z + d / 2, w, h, d, palette[n % palette.length])
    f.box(c, y + 0.053, z + d, w * 0.933, 0.031, 0.004, '#e9e8d9')
    if (i % 3) f.box(c, y + h - 0.058, z + d, w * 0.44, 0.052, 0.004, n % 2 ? '#533e37' : '#e2cf95')
    x += w + (n % 19 === 0 ? 0.071 : 0.002)
  }
}

function smartStack(f: Frame, id: number) {
  f.base(4.11, 0.718)
  f.box(0, 1.097, 0, 4.083, 2.087, 0.032, '#c2beb5')
  f.box(0, 0.136, 0, 4.11, 0.272, 0.694, '#dad5cb')
  f.box(0, 2.122, 0, 4.099, 0.168, 0.724, ivory)
  for (let j = -2; j <= 2; j++) f.box(j, 1.158, 0, 0.064, 1.928, 0.712, ivory)
  for (let i = 0; i < 6; i++) f.box(0, 0.282 + 0.355 * i, 0, 4.098, 0.034, 0.694, cream)
  const titles = ['文学', '艺术', '历史', '社会科学']
  for (const [s, side] of [f, f.at(0, 0, PI)].entries())
    for (let b = 0; b < 4; b++) {
      const bay = side.at(b - 1.5, 0)
      bay.box(0, 2.123, 0.371, 0.852, 0.117, 0.028, '#291e21')
      if (!s || !id) {
        const code = (id * 4 + b + 1).toString().padStart(2, '0')
        bay.sign('A' + code + '   ' + titles[id], 0, 2.123, 0.388, 0.609, 0.093, 'transparent', '#ff5159')
      } else {
        for (let m = -4; m <= 4; m++) bay.box(m * 0.051, 2.122, 0.386, 0.035, 0.052, 0.004, '#dc4248')
      }
      for (let i = 0; i < 5; i++) {
        const seed = 40 * id + 17 * s + b * 5 + i
        const length = i ? 0.827 - (seed % 6) * 0.067 : 0.367
        if (i || seed % 3) books(bay, 0.301 + 0.355 * i, 0.1, length, seed)
      }
    }
  for (const s of [-1, 1]) {
    const end = f.at(s * 2.052, 0, s * half)
    end.box(0, 1.207, 0, 0.733, 1.988, 0.06, ivory)
    end.box(0, 1.36, 0.059, 0.516, 0.741, 0.074, graphite)
    lcd(end.at(0, 0.096), 1.454, 0.481, 0.419)
    end.box(0, 1.116, 0.101, 0.131, 0.041, 0.017, 'steel')
  }
}

function loan(f: Frame) {
  ceiling(f.at(0, 5.461), 27.332, 5.061, '#223b39')
  ceiling(f.at(0, -2.055), 27.332, 9.82)
  wayfinding(f.at(0, 4.33), 'A', '自助借阅区', '#27827a')
  for (const s of [-1, 1]) {
    searchDesk(f.at(s * 2.676, 4.064))
    column(f.at(5.293 * s, 6.08))
    f.plant(4.656 * s, 5.816, 1.596)
    f.plant(5.665 * s, 6.468, 1.082)
  }
  returnWall(f.at(-6.733, 0.288))
  const locker = f.at(-13.21, 2.17, half)
  locker.base(6.083, 0.572)
  locker.box(0, 1.116, 0, 6.083, 2.21, 0.572, '#adaea5')
  for (let j = 0; j < 12; j++)
    for (let i = 0; i < 5; i++) {
      const x = -2.75 + j * 0.5,
        y = 0.276 + i * 0.426
      locker.box(x, y, 0.31, 0.494, 0.42, 0.05, cream)
      locker.box(x + 0.183, y, 0.344, 0.043, 0.081, 0.023, graphite)
      locker.box(x + 0.183, y + 0.02, 0.357, 0.024, 0.016, 0.008, '#76caba')
    }
  for (let i = 0; i < 4; i++) smartStack(f.at(4.169 + i * 2.733, 0.204, -half), i)
  for (const x of [-10.866, -6.551, 5.112, 10.008]) study(f.at(x, -5.176), x < 0)
  column(f.at(-3.399, -5.53), '#8f9998')
  column(f.at(2.067, -5.813), '#8f9998')
  booth(f.at(-1.609, -3.406, half))
  f.plant(-0.186, -4.662, 1.941)
  f.plant(0.853, -3.552, 1.347)
}

function espresso(f: Frame) {
  f.box(0, 1.108, 0, 0.869, 0.059, 0.564, 'steel')
  f.box(0, 1.319, -0.121, 0.846, 0.422, 0.297, graphite)
  f.box(0, 1.486, 0, 0.877, 0.185, 0.561, 'steel')
  f.box(0, 1.472, 0.283, 0.832, 0.119, 0.023, '#394646')
  for (const s of [-1, 1]) {
    const x = s * 0.204
    f.cylinder(x, 1.358, 0.153, 0.083, 0.052, 0.082, graphite)
    f.rod(x, 1.361, 0.163, x + 0.092, 1.38, 0.416, 0.019, '#1d211e')
    f.cylinder(x, 1.295, 0.157, 0.01, 0.01, 0.063, 'steel')
    mug(f.at(x, 0.159), 1.136)
    for (let j = -2; j <= 2; j++)
      f.cushion(x + j * 0.047, 1.465, 0.294, 0.013, 0.014, 0.007, j ? 'steel' : 'light')
    f.rod(s * 0.37, 1.394, 0.103, s * 0.429, 1.213, 0.221, 0.013, 'steel')
  }
  for (let j = -2; j <= 2; j++) {
    f.cylinder(j * 0.132, 1.632, 0.006, 0.045, 0.058, 0.105, ivory)
    f.cylinder(j * 0.132, 1.734, 0.006, 0.045, 0.058, 0.105, ivory)
  }
  for (const x of [-1.061, -0.727]) {
    f.box(x, 1.265, 0, 0.235, 0.374, 0.336, '#34403a')
    f.cylinder(x, 1.572, 0, 0.13, 0.069, 0.238, '#452f24')
    f.cylinder(x, 1.698, 0, 0.135, 0.135, 0.023, graphite)
    f.box(x, 1.334, 0.175, 0.103, 0.073, 0.036, 'steel')
  }
}

function pastryCase(f: Frame) {
  f.box(0, 1.105, 0, 1.515, 0.076, 0.652, '#303b3d')
  f.box(0, 1.718, 0, 1.515, 0.048, 0.652, '#303b3d')
  f.box(0, 1.416, 0, 1.472, 0.602, 0.624, 'glass')
  for (const x of [-0.74, 0.74])
    for (const z of [-0.306, 0.306]) f.box(x, 1.416, z, 0.019, 0.579, 0.019, bronze)
  for (const y of [1.163, 1.436]) {
    f.box(0, y, 0, 1.47, 0.027, 0.575, cream)
    for (let j = -2; j <= 2; j++) {
      const x = j * 0.282
      f.cylinder(x, y + 0.029, 0, 0.125, 0.101, 0.027, ivory)
      f.cylinder(x, y + 0.099, 0, 0.082, 0.087, 0.113, j % 2 ? '#74452d' : '#daa360')
      f.cylinder(x, y + 0.157, 0, 0.087, 0.088, 0.024, ivory)
      f.cushion(x, y + 0.184, 0, 0.029, 0.026, 0.029, '#ba3627')
    }
  }
}

function coffeeBar(f: Frame) {
  f.base(5.989, 0.952)
  f.box(0, 0.491, 0, 5.943, 0.976, 0.921, '#172f2e')
  f.box(0, 1.018, 0, 6.102, 0.117, 1.056, '#938675')
  f.box(0, 0.94, 0.478, 5.957, 0.04, 0.027, 'light')
  f.box(0, 0.095, 0.46, 5.954, 0.087, 0.024, bronze)
  for (let j = -43; j <= 43; j++) f.box(0.068 * j, 0.537, 0.465, 0.038, 0.768, 0.031, '#29423e')
  f.rod(-2.87, 0.187, 0.604, 2.87, 0.187, 0.604, 0.023, bronze)
  for (let j = -2; j <= 2; j++) f.rod(j * 1.344, 0.182, 0.473, j * 1.344, 0.187, 0.604, 0.018, bronze)
  f.box(-0.138, 0.547, 0.497, 1.726, 0.486, 0.04, '#183632')
  f.sign('COFFEE', -0.138, 0.541, 0.521, 1.297, 0.24, 'transparent', '#ecc986')
  espresso(f.at(-1.327, -0.097))
  pastryCase(f.at(1.965, 0.084))
  f.box(0.367, 1.199, 0.027, 0.066, 0.257, 0.067, graphite)
  lcd(f.at(0.367, 0.062), 1.369, 0.446, 0.28)
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 6; i++)
      f.cylinder(-0.647 + j * 0.157, 1.148 + i * 0.031, 0.114, 0.062, 0.043, 0.141, ivory)
  const wall = f.at(0, -2.877)
  wall.base(6.73, 0.179)
  wall.box(0, 2.043, 0, 6.718, 4.055, 0.174, '#465956')
  wall.box(0, 0.517, 0.426, 6.718, 0.955, 0.745, 'walnut')
  wall.box(0, 1.012, 0.427, 6.718, 0.065, 0.752, cream)
  wall.sign('阅 读 咖 啡', 0, 3.167, 0.094, 2.684, 0.416, 'transparent', '#f7d89f')
  for (const [i, title] of ['ESPRESSO', 'LATTE', 'TEA'].entries()) {
    const x = (i - 1) * 1.698
    wall.box(x, 2.212, 0.123, 1.567, 1.103, 0.083, 'walnut')
    wall.box(x, 2.212, 0.171, 1.527, 1.065, 0.027, '#183431')
    wall.sign(title, x, 2.538, 0.188, 0.874, 0.134, 'transparent', '#f4dcb7')
    for (let j = 0; j < 5; j++) {
      wall.box(x - 0.201, 2.336 - j * 0.128, 0.186, 0.576 + 0.166 * cos(i + j), 0.024, 0.004, '#c4baa1')
      wall.box(x + 0.43, 2.336 - j * 0.128, 0.186, 0.134, 0.024, 0.004, '#c4baa1')
    }
    const lamp = f.at(x, 0.28)
    lamp.rod(0, 2.494, 0, 0, 4.027, 0, 0.012, graphite)
    lamp.cylinder(0, 2.614, 0, 0.063, 0.064, 0.138, bronze)
    lamp.cylinder(0, 2.467, 0, 0.096, 0.239, 0.182, '#293b37', 24)
    lamp.cylinder(0, 2.374, 0, 0.213, 0.213, 0.008, 'light', 24)
  }
}

function gift(f: Frame, y: number, color: string) {
  f.box(0, y + 0.13, 0, 0.199, 0.257, 0.081, color)
  f.box(0, y + 0.156, 0.043, 0.101, 0.121, 0.005, '#e3ceaa')
  f.box(0, y + 0.17, 0.047, 0.074, 0.049, 0.005, '#995847')
  f.box(0, y + 0.062, 0.041, 0.112, 0.008, 0.006, ivory)
}

function boutique(f: Frame, seed: number) {
  f.base(3.334, 1.076)
  f.box(0, 0.536, 0, 3.23, 0.98, 0.056, 'oak')
  for (const x of [-1.623, -0.54, 0.54, 1.623]) f.box(x, 0.532, 0, 0.052, 1.064, 1.055, 'wood')
  for (const y of [0.084, 0.537, 1.048]) f.box(0, y, 0, 3.344, 0.052, 1.064, 'wood')
  f.box(0, 1.214, 0, 2.713, 0.284, 0.419, '#35504a')
  for (let i = -5; i <= 5; i++) {
    const color = palette[(seed + i + 5) % palette.length]
    gift(f.at(i * 0.237, 0.027, sin(i) * 0.277), 1.356, color)
    if (i % 2) mug(f.at(i * 0.269, 0.368), 1.076, color)
    else
      for (let j = 0; j < 4; j++)
        f.box(
          0.269 * i,
          1.097 + j * 0.044,
          0.366,
          0.258,
          0.04,
          0.207,
          palette[(seed + 4 * j) % palette.length],
          0.103 * cos(i * j),
        )
    for (const s of [-1, 1]) {
      const x = i * 0.264 + 0.081 * sin(i)
      if (i === -2 || i === 2) continue
      f.box(x, 0.239, s * 0.261, 0.217, 0.227, 0.324, color)
      f.box(x, 0.34, s * 0.261, 0.224, 0.041, 0.333, 'oak')
      if (i % 3) gift(f.at(x, s * 0.345, s > 0 ? 0 : PI), 0.568, color)
      else mug(f.at(x, s * 0.326), 0.572, color)
    }
  }
}

function toteWall(f: Frame) {
  f.base(10.32, 0.367)
  f.box(0, 2.023, 0, 10.312, 4.029, 0.227, 'wood')
  for (let i = -8; i <= 8; i++) f.box(i * 0.593, 2.028, 0.113, 0.009, 4.034, 0.009, '#9e7e5e')
  f.sign('文 创 空 间', 0, 3.028, 0.124, 2.635, 0.392, 'transparent', '#714a33')
  f.box(0, 1.109, 0.291, 9.62, 0.046, 0.539, 'oak')
  f.box(0, 0.559, 0.271, 9.59, 1.101, 0.483, 'wood')
  f.rod(-4.698, 2.447, 0.21, 4.698, 2.447, 0.21, 0.025, bronze)
  for (let i = -7; i <= 7; i++) {
    const x = i * 0.596,
      y = 1.821 + 0.096 * sin(i)
    const m = palette[i + 7]
    f.box(x, y, 0.294, 0.407, 0.461, 0.078, m)
    for (const s of [-1, 1]) {
      f.rod(x + 0.128 * s, y + 0.2, 0.333, x + 0.069 * s, 2.45, 0.214, 0.017, m)
      f.rod(x, 2.454, 0.211, x + 0.069 * s, 2.45, 0.214, 0.017, m)
    }
    for (let j = -2; j <= 2; j++)
      f.box(x + j * 0.048, y, 0.339, 0.036, 0.176 - abs(j) * 0.043, 0.009, '#996749')
    gift(f.at(x + 0.071, 0.331), 1.131, palette[14 - i - 7])
  }
}

function cafe(f: Frame) {
  ceiling(f.at(0, -0.5), 25.723, 10.868, '#342426')
  wayfinding(f.at(0, 3.8), 'C', '文创空间', '#9e3834')
  coffeeBar(f.at(-4.793, -2.809))
  toteWall(f.at(5.563, -5.685))
  boutique(f.at(3.359, -0.12, half), 4)
  boutique(f.at(6.715, -0.12, half), 14)
  boutique(f.at(10.104, -0.12, half), 6)
  f.plant(2.369, 2.79, 1.966)
  f.plant(11.601, -3.116, 1.779)
  for (const x of [-7.884, 8.51]) column(f.at(x, 3.108), '#929e99')
  for (const x of [-10.576, -5.053]) {
    for (const z of x < -7 ? [-3.813, -0.334, 3.033] : [1.143]) {
      const table = f.at(x, z)
      table.base(2.431, 0.973)
      table.cylinder(0, 0.026, 0, 0.236, 0.312, 0.05, graphite)
      table.cylinder(0, 0.378, 0, 0.043, 0.053, 0.724, graphite)
      table.cylinder(0, 0.744, 0, 0.539, 0.539, 0.065, 'walnut', 30)
      for (const s of [-1, 1]) chair(table.at(0.803 * s, 0, -s * half), '#af6242')
      mug(table.at(-0.227, -0.167), 0.778)
      openBook(table.at(0.236, 0.033, half), 0.778)
    }
  }
  f.plant(-2.766, 2.546, 1.614)
  f.plant(-11.589, 1.335, 1.795)
  const bookcase = f.at(-0.293, -4.483)
  bookcase.base(2.182, 0.47)
  bookcase.box(0, 0.894, 0, 2.17, 1.778, 0.157, 'oak')
  for (const x of [-1.073, 0, 1.073]) bookcase.box(x, 0.889, 0, 0.037, 1.778, 0.462, 'wood')
  for (let i = 0; i < 5; i++) {
    bookcase.box(0, 0.131 + i * 0.403, 0, 2.187, 0.047, 0.473, 'oak')
    if (i < 4)
      for (const x of [-0.539, 0.539]) books(bookcase.at(x, 0), 0.155 + i * 0.403, 0.081, 0.972, i + x)
  }
}

export function buildWings(k: Kit) {
  reading(new Frame(k, -25, 6.5, half))
  cafe(new Frame(k, 0, -20))
  loan(new Frame(k, 25, 0, -half))
}
