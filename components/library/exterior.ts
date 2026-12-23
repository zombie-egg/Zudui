import * as THREE from 'three'

// Metres. The promenade entrance faces +Z. The drone looked across the
// fountain towards -X, perpendicular to the glass entrance.
export const exteriorViews = {
  aerial: { eye: [239, 114, -16], target: [1, 22, -20], fov: 51 },
  gate: { eye: [0.1, 3.38, 48.8], target: [0, 3.55, 19], fov: 64 },
} as const

const { sin, cos, PI, max, min } = Math
const tau = PI * 2
const V = THREE.Vector3
type Point = THREE.Vector3
type Loop = (t: number, y: number, offset: number) => Point

// Batch the static surfaces per material. In particular, a curtain wall with
// thousands of windows only needs one draw call and one set of attributes.
class Surfaces {
  positions: number[] = []
  colors: number[] = []
  uv: number[] = []
  indices: number[] = []
  color = new THREE.Color()

  triangle(a: Point, b: Point, c: Point, color: number) {
    const i = this.positions.length / 3
    this.positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
    this.color.setHex(color)
    const { r, g, b: blue } = this.color
    this.colors.push(r, g, blue, r, g, blue, r, g, blue)
    this.indices.push(i, i + 1, i + 2)
    this.uv.push(0, 0, 1, 0, 0, 1)
  }

  quad(a: Point, b: Point, c: Point, d: Point, color: number, u0 = 0, v0 = 0, u1 = 1, v1 = 1) {
    const i = this.positions.length / 3
    this.positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z)
    this.color.setHex(color)
    const { r, g, b: blue } = this.color
    this.colors.push(r, g, blue, r, g, blue, r, g, blue, r, g, blue)
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
    this.uv.push(u0, v0, u1, v0, u1, v1, u0, v1)
  }

  // A strip between arbitrary sections of a curved façade or terrace.
  strip(
    loop: Loop,
    n: number,
    color: number,
    y: number,
    h: number,
    inset: number,
    end = inset,
    repeat = 1,
    rows = 1,
  ) {
    for (let i = 0; i < n; i++) {
      const a = i / n
      const b = (i + 1) / n
      this.quad(
        loop(a, y, inset),
        loop(b, y, inset),
        loop(b, h, end),
        loop(a, h, end),
        color,
        a * repeat,
        0,
        b * repeat,
        rows,
      )
    }
  }

  cap(loop: Loop, n: number, color: number, y: number, offset = 0) {
    const centre = loop(0, y, offset).lerp(loop(0.5, y, offset), 0.5)
    for (let i = 0; i < n; i++) {
      this.triangle(centre, loop(i / n, y, offset), loop((i + 1) / n, y, offset), color)
    }
  }

  box(x: number, y: number, z: number, w: number, h: number, depth: number, color: number) {
    const x0 = x - w / 2,
      x1 = x + w / 2
    const z0 = z - depth / 2,
      z1 = z + depth / 2
    const a = new V(x0, y, z0),
      b = new V(x1, y, z0),
      c = new V(x1, y, z1),
      d = new V(x0, y, z1)
    const e = new V(x0, y + h, z0),
      f = new V(x1, y + h, z0),
      g = new V(x1, y + h, z1),
      j = new V(x0, y + h, z1)
    this.quad(a, b, c, d, color)
    this.quad(e, j, g, f, color)
    this.quad(d, c, g, j, color)
    this.quad(c, b, f, g, color)
    this.quad(b, a, e, f, color)
    this.quad(a, d, j, e, color)
  }

  post(x: number, y: number, z: number, r: number, h: number, top: number, color: number, n = 9) {
    const ring: Loop = (t, height, radius) =>
      new V(x + radius * cos(t * tau), height, z + radius * sin(t * tau))
    this.strip(ring, n, color, y, y + h, r, top)
    this.cap(ring, n, color, y + h, top)
  }

  mesh(
    scene: THREE.Scene,
    material: THREE.Material = new THREE.MeshLambertMaterial(),
    cast = true,
    receive = true,
  ) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    material.side = THREE.DoubleSide
    material.vertexColors = true
    const mesh = new THREE.Mesh(geometry, material)
    mesh.castShadow = cast
    mesh.receiveShadow = receive
    scene.add(mesh)
  }
}

function texture(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d')!)
  const map = new THREE.CanvasTexture(canvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 4
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

function oval(x: number, z: number, w: number, d: number): Loop {
  return (t, y, offset) => new V(x + (w + offset) * cos(t * tau), y, z + (d + offset) * sin(t * tau))
}

// One Fourier harmonic rounds the three corners. Varying its phase with
// height rotates the high-rise while the lower petals step back independently.
function petal(x: number, z: number, w: number, d: number, phase: number, tower = false): Loop {
  return (t, y, offset) => {
    const a = t * tau
    // Keep the first two storeys plumb where the entrance meets the tower.
    const q = max(0, (y - 13.6) / 77.2)
    const r = tower ? 0.187 : 0.195
    const wave = 2 * a - phase - (tower ? 0.83 * q : 0)
    const setback = tower ? 1.1 * sin(q * PI) - 0.5 * q : max(0, y - 7) * 0.067
    return new V(
      x + (w + offset - setback) * (cos(a) + r * cos(wave)) - (tower ? q * 3.2 : 0),
      y,
      z + (d + offset - setback) * (sin(a) - r * sin(wave)),
    )
  }
}

// Li-inspired openwork. The alpha-tested screen sits a metre off the glass,
// so the diamonds cast real shadows without tessellating each tiny opening.
function lattice() {
  return texture(512, 512, (ctx) => {
    ctx.fillStyle = '#fffcf4'
    ctx.strokeStyle = '#fffcf4'
    ctx.lineJoin = 'miter'
    const path = (points: number[], width: number) => {
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.moveTo(points[0], points[1])
      for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
      ctx.stroke()
    }
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        if ((i + j) % 2) continue
        ctx.save()
        ctx.translate(256 + 256 * i, 256 + 256 * j)
        ctx.rotate(PI / 4)
        ctx.lineWidth = 14
        ctx.strokeRect(-181, -181, 362, 362)
        ctx.lineWidth = 23
        ctx.strokeRect(-145, -145, 290, 290)
        for (let side = 0; side < 4; side++) {
          ctx.rotate(PI / 2)
          path([-181, -104, -32, -104, -32, 0, 0, 0], 24)
          path([-142, -62, -74, -62, -74, -16], 22)
          ctx.fillRect(-114, -34, 21, 21)
          path([0, -181, 0, -65, 32, -65], 20)
        }
        ctx.restore()
      }
  })
}

function curtainGlass() {
  return new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 norm, pos, tint;
      varying vec2 pane;
      void main() {
        pos = position; norm = normal; tint = color; pane = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 norm, pos, tint;
      varying vec2 pane;
      void main() {
        vec3 incident = normalize(pos - cameraPosition);
        vec3 n = normalize(norm);
        vec3 r = reflect(incident, n);
        float edge = 1.0 - abs(dot(n, incident));
        float ripple = sin(13.0 * r.x + 19.0 * r.z) + 0.45 * sin(27.0 * r.x + 22.0 * r.y);
        float treeLine = sin(50.0 * r.x) * sin(26.0 * r.z) + 0.25 * sin(224.0 * r.x + 7.0 * r.z);
        float horizon = smoothstep(0.01, 0.135, r.y + 0.021 * ripple - 0.056 * treeLine);
        vec3 ground = vec3(0.043, 0.091, 0.094) * (1.0 + 0.25 * ripple);
        vec3 sky = mix(vec3(0.49, 0.66, 0.73), vec3(0.075, 0.32, 0.48), clamp(r.y*1.95, 0.0, 1.0));
        sky *= 0.77 + 0.21 * sin(24.0 * r.y + 3.0 * ripple);
        vec3 light = mix(ground, sky, horizon);
        vec2 p = fract(pane);
        float shadow = 1.0 - 0.67 * smoothstep(0.59, 1.0, p.y);
        float frame = min(p.x, 1.0 - p.x);
        vec3 col = (tint * (0.22 + p.y * 0.33) + light * (0.42 + 0.45 * edge * edge)) * shadow;
        col *= 0.72 + 0.28 * smoothstep(0.0, 0.24, abs(sin(17.0 * r.x + 4.0 * r.z)));
        col *= 0.71 + 0.29 * smoothstep(0.0, 0.63, pos.y * 0.166);
        col *= 0.34 + 0.66 * smoothstep(0.0, 0.023, frame);
        col += vec3(1.0, 0.89, 0.69) * 0.24 * (1.0 - smoothstep(0.004, 0.012, abs(p.y - 0.75))) * step(0.17, frame);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

function architecture(scene: THREE.Scene, random: () => number) {
  const stone = new Surfaces(),
    glass = new Surfaces(),
    screens = new Surfaces(),
    trim = new Surfaces()
  const ivory = 0xfff9ec,
    silver = 0xe3ebe9
  const glazing = [0x527b89, 0x436b78, 0x578797, 0x345a65, 0x648e9a, 0x3b6778]

  function windows(loop: Loop, n: number, y: number, top: number, offset: number, count = 1) {
    for (let i = 0; i < n; i++) {
      const a = i / n,
        b = (i + 1) / n
      const shade = glazing[Math.floor(random() * glazing.length)]
      glass.quad(
        loop(a, y, offset),
        loop(b, y, offset),
        loop(b, top, offset),
        loop(a, top, offset),
        shade,
        0,
        0,
        count,
        1,
      )
      trim.quad(
        loop(a, y, offset + 0.03),
        loop(a + 0.04 / n, y, offset + 0.03),
        loop(a + 0.04 / n, top, offset + 0.03),
        loop(a, top, offset + 0.03),
        0x294148,
      )
    }
  }

  function ledge(loop: Loop, n: number, y: number, h: number, depth: number, base = 0) {
    stone.strip(loop, n, ivory, y, y + h, depth)
    stone.strip(loop, n, 0xe7e2d7, y, y, base, depth)
    stone.strip(loop, n, 0xf5f2e8, y + h, y + h, depth, base)
  }

  const outline = petal(-31.85, 5, 24.8, 23, 1.7, true)
  const tower: Loop = (t, y, offset) => {
    // Trim the sun shades flush with the entrance column.
    const p = outline(t, y, offset)
    if (y < 13.6 && offset > 0.24 && p.x > -6.75 && p.z > 16) p.x = -6.75
    return p
  }
  const bays = 78
  for (let floor = 0; floor < 18; floor++) {
    const y = floor * 5
    windows(tower, bays, y, y + 5, 0)
    ledge(tower, bays, y + 0.12, 0.19, 0.85)
    ledge(tower, bays, y + 3.26, 0.17, 0.69)
    ledge(tower, bays, y + 4.64, 0.19, 0.94)
    for (const [height, reach] of [
      [0.12, 0.85],
      [3.26, 0.69],
      [4.64, 0.94],
    ]) {
      trim.strip(tower, bays, 0xffe2a1, y + height, y + height + 0.19, reach + 0.011)
    }
    stone.strip(tower, bays, 0x99a6ac, y + 3.45, y + 4.62, 0.06)
    trim.strip(tower, bays, silver, y + 1.05, y + 1.13, 0.18)
  }
  ledge(tower, bays, 89.95, 0.85, 1.05, -1.2)
  stone.cap(tower, bays, 0xd8d8cc, 90)
  stone.strip(tower, bays, silver, 90, 90.8, -1.2)
  stone.strip(tower, bays, ivory, 90.08, 90.4, -6)
  glass.cap(tower, bays, 0x48868f, 90.41, -6)
  for (let i = 0; i < 18; i++) {
    const t = i / 18
    trim.quad(
      tower(t, 90.44, -6),
      tower(t + 0.003, 90.44, -6),
      tower(t + 0.003, 90.44, -16),
      tower(t, 90.44, -16),
      ivory,
    )
  }
  stone.cap(tower, bays, ivory, 90.46, -16)
  stone.box(-34, 90, 5, 15.5, 2.6, 15, 0xc6bca7)
  stone.box(-34, 92.6, 5, 16.5, 0.2, 15.8, ivory)
  for (const z of [-9, -6, 13, 17]) {
    trim.post(-31, 90.03, z, 0.1, 6.22, 0.08, 0x72777b, 6)
    trim.box(-31, 94.03, z, 0.58, 1.94, 0.34, 0xcbd0c9)
  }

  const petals = [
    petal(30, 10.1, 22, 21.5, PI - 1.7),
    petal(30, -38.8, 23.5, 21.7, -2.5),
    petal(19, -76, 24.5, 23.5, -1.2),
    petal(-19, -56, 24, 21.5, -2.32),
    petal(-40, -29, 20.5, 21.5, 0.77),
  ]
  petals.forEach((loop, index) => {
    const n = 72
    const floors = [5, 5, 4, 5, 4][index]
    for (let level = 0; level < floors; level++) {
      const y = 5.7 * level
      const offset = level === 0 && index !== 0 ? -2.8 : 0
      windows(loop, n, y, y + 5.7, offset)
      if (level > 0) {
        screens.strip(loop, n, ivory, y + 0.09, y + 5.1, 0.89, 0.89, 37, 1.38)
      } else if (!index) {
        const nearGate: Loop = (t, height, r) => loop(0.16 + t * 0.258, height, r)
        screens.strip(nearGate, 30, ivory, 0.1, 5, 0.89, 0.89, 11, 1.38)
      }
      ledge(loop, n, y + 4.95, 1.69, 1.66, offset)
      trim.strip(loop, n, silver, y + 3.05, y + 3.14, offset + 0.13)
    }
    const roof = floors * 5.7
    stone.cap(loop, n, 0xd6d4c2, roof)
    stone.strip(loop, n, ivory, roof, roof + 0.94, 0)
    stone.strip(loop, n, 0x709146, roof + 0.05, roof + 0.05, -0.6, -2.4)
    stone.strip(loop, n, ivory, roof, roof + 0.44, -3.6)
    stone.strip(loop, n, ivory, roof + 0.45, roof + 0.45, -3.6, -4)
    stone.cap(loop, n, index > 1 ? 0x72964c : 0xebe7d9, roof + 0.36, -3.9)
    for (let i = 0; i < 18; i++) {
      const t = i / 18
      trim.quad(
        loop(t, roof + 0.47, -3.7),
        loop(t + 0.003, roof + 0.47, -3.7),
        loop(t + 0.003, roof + 0.47, -13),
        loop(t, roof + 0.47, -13),
        ivory,
      )
    }
    stone.cap(loop, n, index > 1 ? 0x54703d : ivory, roof + 0.48, -13)
    for (let i = 0; i < 3; i++) {
      const t = i / 3
      trim.quad(
        loop(t, roof + 0.51, -4),
        loop(t + 0.033, roof + 0.51, -4),
        loop(t + 0.33, roof + 0.51, -5),
        loop(t + 0.33, roof + 0.51, -3),
        ivory,
      )
    }
  })

  // A triangular atrium roof joins the flanking petals. Its lower arch opens
  // to the shallow oval pool on the other side of the building.
  const atrium = petal(0, -15, 23.4, 21.6, 0)
  stone.cap(atrium, 64, ivory, 16.5)
  glass.cap(atrium, 64, 0x437c87, 16.59, -1.34)
  windows(atrium, 72, 0, 16.5, -1.15)
  for (const h of [4.9, 10.65, 16.15]) ledge(atrium, 72, h, 0.57, 0.6, -1.3)
  for (let i = 0; i < 17; i++) {
    const t = (i + 0.5) / 34
    trim.quad(
      atrium(t, 16.62, -1.2),
      atrium(t + 0.002, 16.62, -1.2),
      atrium(1 - t - 0.002, 16.62, -1.2),
      atrium(1 - t, 16.62, -1.2),
      ivory,
    )
  }
  const poolEntry: Loop = (t, y, r) => new V(43 + 20 * (t - 0.5) ** 2 + r, y, -1 - t * 26)
  windows(poolEntry, 24, 0, 12, 0)
  for (const h of [4.5, 9.35, 11.35]) ledge(poolEntry, 40, h, 0.73, 0.56)
  stone.box(34, 11.8, -14, 18, 0.2, 24, ivory)
  stone.box(43.4, 0.05, -14, 0.12, 4.5, 5.3, 0x18313b)
  for (const z of [-16.5, -15.25, -12.75, -11.5]) trim.box(43.52, 0, z, 0.16, 4.48, 0.086, silver)

  // The central concave wall links the tower to the perforated east wing.
  const entry: Loop = (t, y, offset) => {
    const x = t * 19 - 9.5
    return new V(x, y, 18 + 0.028 * min(6.5, Math.abs(x)) ** 2 + offset)
  }
  for (const [y, top] of [
    [0, 5.5],
    [5.5, 11.5],
  ]) {
    windows(entry, 16, y, top, 0)
    trim.strip(entry, 32, silver, y + 2.78, y + 2.92, 0.1)
    trim.strip(entry, 32, silver, y + 4.16, y + 4.28, 0.12)
  }
  ledge(entry, 40, 5.11, 1.54, 0.36, -1.7)
  ledge(entry, 40, 10.66, 3.07, 0.45, -1.7)
  stone.box(-6.7, 0, 19.07, 0.49, 13.63, 1.07, ivory)
  stone.box(5.83, 0, 19.02, 0.49, 13.63, 1.07, ivory)
  stone.box(0, 0, -1.6, 41, 13.54, 36, 0xe6ebe6)
  stone.strip(entry, 40, 0xf6efe4, 13.55, 13.55, -5.3, 0)
  stone.strip(entry, 40, ivory, 12.1, 13.73, -1.7)
  const skylight = oval(0, -2, 13, 11)
  glass.cap(skylight, 48, 0x668991, 13.66)
  for (let i = -10; i <= 10; i++) {
    trim.box(i, 13.67, -2, 0.16, 0.15, 22 * Math.sqrt(1 - (i * i) / 169), silver)
  }

  const canopy: Loop = (t, y, off) => entry(0.27 + t * 0.46, y, off)
  glass.strip(canopy, 24, 0x83a9b1, 4.38, 4.38, 0.04, 1.93)
  for (const depth of [0.35, 1.2, 1.95]) ledge(canopy, 24, 4.27, 0.13, depth, depth - 0.1)
  for (let i = -4; i <= 4; i += 2) trim.box(i, 4.22, 19 + 0.035 * i * i, 0.065, 0.08, 2, silver)
  for (const x of [-2.3, -1.19, 0, 2.17]) stone.box(x, 0, 18.34, 0.128, 2.92, 0.26, silver)
  stone.box(-0.055, 2.81, 18.34, 4.62, 0.115, 0.27, silver)
  stone.box(-1.16, 0.05, 18.34, 2.27, 0.12, 0.27, silver)
  for (const x of [-1.38, -0.99, 2]) trim.box(x, 0.86, 18.56, 0.042, 1.07, 0.065, silver)
  stone.box(1.05, 0.02, 18.22, 2.09, 2.79, 0.08, 0x13242a)
  stone.box(1.05, 0.025, 18.75, 2.08, 0.02, 1.1, 0x2b383c)
  for (const x of [0.42, 1.65]) {
    trim.box(x, 0.04, 18.27, 0.067, 1.2, 0.06, 0x98b0ab)
    trim.box(x, 1.24, 18.27, 0.08, 0.055, 0.065, 0x7bf8c2)
  }
  for (let i = -1; i <= 1; i++) trim.box(1.05 + i * 0.62, 2.54, 18.27, 0.17, 0.03, 0.045, 0xfff3d8)
  stone.box(2.9, 0.24, 18.45, 1, 2, 0.17, 0x155c78)
  for (let i = 0; i < 16; i++) trim.box(2.9, 0.52 + i * 0.09, 18.54, 0.79, 0.012, 0.012, 0x6aaec4)
  for (const x of [6.2, 7.12, 8.04]) trim.box(x, 0, 20.1, 0.074, 2.9, 0.12, silver)
  trim.box(7.12, 2.89, 20.1, 1.92, 0.081, 0.12, silver)
  glass.quad(new V(6.18, 0, 20), new V(8.05, 0, 20), new V(8.05, 2.86, 20), new V(6.18, 2.86, 20), 0x385a61)

  function sign(width: number, bottom: number, height: number, offset: number, primary: boolean) {
    const surface = new Surfaces()
    const map = texture(1536, primary ? 768 : 224, (ctx) => {
      ctx.textAlign = 'center'
      ctx.shadowColor = 'rgba(54,34,18,0.78)'
      ctx.shadowOffsetX = 4
      ctx.shadowOffsetY = 6
      ctx.shadowBlur = 3
      const gold = ctx.createLinearGradient(0, 0, 0, ctx.canvas.height)
      gold.addColorStop(0, '#a7713d')
      gold.addColorStop(0.48, '#d6aa6b')
      gold.addColorStop(1, '#6b411c')
      ctx.fillStyle = gold
      if (primary) {
        ctx.font = 'bold 384px STKaiti, KaiTi, serif'
        ctx.fillText('圖 書 館', 768, 441)
        ctx.font = 'bold 186px Georgia, serif'
        ctx.fillText('Library', 768, 662)
      } else {
        ctx.font = 'bold 90px Microsoft YaHei, sans-serif'
        ctx.fillText('海南陵水黎安国际教育创新试验区', 859, 116)
        ctx.font = 'bold 38px Arial, sans-serif'
        ctx.fillText('Hainan Lingshui Li’an International Education Innovation Pilot Zone', 859, 176)
        for (let i = 0; i < 4; i++) {
          const x = 56 + 37 * i,
            y = 74 - min(2, i) * 20
          ctx.beginPath()
          ctx.moveTo(x + 30, y)
          ctx.quadraticCurveTo(x - 28, 112, x + 21, 161)
          ctx.lineTo(x + 38, 161)
          ctx.quadraticCurveTo(x + 23, 106, x + 30, y)
          ctx.fill()
        }
        ctx.fillRect(38, 169, 181, 9)
      }
    })
    const arc: Loop = (t, y, off) => entry(0.5 + ((t - 0.5) * width) / 19, y, off)
    surface.strip(arc, 32, 0xffffff, bottom, bottom + height, offset)
    surface.mesh(
      scene,
      new THREE.MeshBasicMaterial({ map, alphaTest: 0.23, toneMapped: false }),
      false,
      false,
    )
  }
  sign(5.34, 10.8, 2.67, 0.51, true)
  sign(6.8, 5.32, 1.11, 0.45, false)
  // Freestanding folded blue welcome board beside the west curtain wall.
  const welcome = new Surfaces()
  const board = texture(1408, 448, (c) => {
    const polygon = (ink: string, xy: number[]) => {
      c.fillStyle = ink
      c.beginPath()
      c.moveTo(xy[0], xy[1])
      for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1])
      c.closePath()
      c.fill()
    }
    polygon('#037aab', [710, 424, 652, 142, 1187, 12, 1402, 421])
    polygon('#23bbe0', [743, 430, 714, 158, 1163, 40, 1363, 421])
    polygon('#09377a', [48, 419, 232, 7, 1008, 154, 1192, 421])
    polygon('#176aba', [0, 438, 38, 188, 756, 12, 893, 425])
    polygon('#08beca', [8, 431, 47, 204, 738, 37, 861, 432])
    c.fillStyle = '#f6faff'
    c.font = 'italic bold 108px "Microsoft YaHei", sans-serif'
    c.fillText('至诚志远   博学笃行', 130, 378, 1170)
    c.font = 'bold 25px "Microsoft YaHei", sans-serif'
    c.fillText('海南陵水黎安国际教育创新试验区', 272, 184, 477)
    c.fillRect(15, 401, 1350, 23)
  })
  const notice: Loop = (t, y, r) => new V(-19.5 + t * 11.8, y, 27.1 - t * 3.31 + r)
  welcome.strip(notice, 8, 0xffffff, 0.12, 3.84, 0)
  welcome.mesh(scene, new THREE.MeshBasicMaterial({ map: board, alphaTest: 0.31, toneMapped: false }))
  stone.strip(notice, 8, silver, 0.04, 0.28, 0.01)
  for (let i = 0; i < 9; i++) {
    const x = 11.1 + 1.67 * i
    trim.post(x, 0.04, 30.12, 0.041, 1.19, 0.041, silver)
  }
  trim.box(17.8, 1.24, 30.12, 13.5, 0.074, 0.09, silver)
  trim.box(17.8, 0.16, 30.12, 13.5, 0.054, 0.07, silver)
  stone.mesh(scene)
  glass.mesh(scene, curtainGlass())
  trim.mesh(scene, new THREE.MeshLambertMaterial(), false)
  screens.mesh(scene, new THREE.MeshLambertMaterial({ map: lattice(), alphaTest: 0.44 }))
}

function coast(scene: THREE.Scene, random: () => number) {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1350, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      toneMapped: false,
      vertexShader: `
      varying vec3 ray;
      void main(){
        ray = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
      }`,
      fragmentShader: `
      varying vec3 ray;
      float hash(vec2 p){
        vec3 n = fract(p.xyx * vec3(0.103, 0.104, 0.0973));
        n += dot(n, n.yzx + 33.33);
        return fract((n.x + n.y) * n.z);
      }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f *= f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
                   mix(hash(i+vec2(0,1)), hash(i+vec2(1)), f.x), f.y);
      }
      void main(){
        vec3 d = normalize(ray);
        float h = max(d.y, 0.0);
        float sun = max(0.0, dot(d, normalize(vec3(-0.55, 0.9, 0.62))));
        vec3 c = mix(vec3(0.75, 0.86, 0.94), vec3(0.075, 0.35, 0.73), 1.0-exp(-6.7*h));
        vec2 p = d.xz / (h+0.026) * 1.2;
        float fog = noise(p)*0.50 + noise(p*2.3)*0.26 + noise(p*4.7)*0.16 + noise(p*10.6)*0.08;
        float cloud = smoothstep(0.47, 0.69, fog) * smoothstep(0.018, 0.11, h);
        c = mix(c, vec3(0.98, 0.997, 1.0), cloud * 0.92);
        c += vec3(1.0, 0.93, 0.73) * (0.21 * pow(sun, 6.0) + 0.8 * pow(sun, 160.0));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = -2
  scene.add(sky)

  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(2400, 2400),
    new THREE.ShaderMaterial({
      toneMapped: false,
      vertexShader: `
      varying vec3 world;
      void main(){
        world = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }`,
      fragmentShader: `
      varying vec3 world;
      void main(){
        vec2 p = world.xz;
        float d = length(world-cameraPosition);
        float depth = -p.y - 145.0 - 12.0 * sin(p.x * 0.026);
        float wave = sin(p.y*2.76 + 0.41*sin(p.x*2.8) + 2.2*sin(p.x*0.45+p.y));
        vec3 c = mix(vec3(.36,.65,.59), vec3(.016,.18,.39), smoothstep(-9.0, 68.0, depth));
        c += 0.013 * wave + 0.027 * sin(p.x * 0.016 + sin(p.y*0.145));
        c += 0.13 * pow(max(0.0, wave), 14.0) * pow(max(0.0, sin(p.y*8.3 + sin(p.x*3.2))), 4.0);
        c = mix(c,vec3(0.75,0.86,0.94), smoothstep(305.0,870.0,d));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
    }),
  )
  sea.rotation.x = -PI / 2
  sea.position.y = -2.5
  scene.add(sea)

  const land = new Surfaces()
  for (let j = 0; j < 3; j++) {
    const radius = 780 - 114 * j
    const hill = (i: number, top: boolean) => {
      const a = (i * tau) / 256
      const v = a + j * 0.9
      const y =
        (1.1 + sin(v * 6) * 0.44 + cos(v * 17) * 0.19 + sin(v * 39) * 0.094 + cos(v * 84) * 0.042) *
        (0.54 + 0.46 * sin(a + 1.25)) *
        (104 - j * 24)
      const len = radius + (top ? 0 : -126)
      return new V(len * cos(a), top ? y + 1 : -3, len * sin(a))
    }
    for (let i = 0; i < 256; i++) {
      land.quad(
        hill(i, false),
        hill(i + 1, false),
        hill(i + 1, true),
        hill(i, true),
        [0x759ca0, 0x518d91, 0x477e74][j],
      )
    }
  }
  const shore: Loop = (t, y, offset) =>
    new V(1200 * (t - 0.5), y, offset - 145 - 12 * sin(31.2 * (t - 0.5)))
  land.strip(shore, 96, 0xfff7e7, -2.26, -2.22, -3, 1)
  land.strip(shore, 96, 0xf3dfb4, -2.22, -0.75, 1, 17)
  land.strip(shore, 96, 0x669452, -0.75, -0.4, 17, 1100)
  land.mesh(scene, new THREE.MeshLambertMaterial(), false)

  const grass = texture(512, 512, (ctx) => {
    ctx.fillStyle = '#759443'
    ctx.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 36000; i++) {
      const x = 512 * random(),
        y = 512 * random(),
        r = i < 2400 ? 12 : 2.3
      ctx.fillStyle = ['#29542414', '#ebd78317', '#4b73251f'][i % 3]
      ctx.fillRect(x, y, r * 1.31, r)
    }
  })
  const grassland = new Surfaces()
  grassland.strip(shore, 96, 0xffffff, -0.49, -0.45, 21, 500, 23, 10)
  grassland.mesh(scene, new THREE.MeshLambertMaterial({ map: grass }), false)
}

function gardens(scene: THREE.Scene, random: () => number) {
  const paving = new Surfaces(),
    borders = new Surfaces(),
    trees = new Surfaces(),
    leaves = new Surfaces()
  const lawn = new Surfaces(),
    shade = new Surfaces()
  const occlusion = texture(128, 128, (ctx) => {
    const falloff = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    falloff.addColorStop(0, '#071c1ac6')
    falloff.addColorStop(0.35, '#17291f90')
    falloff.addColorStop(1, '#20362800')
    ctx.fillStyle = falloff
    ctx.fillRect(0, 0, 128, 128)
  })
  function shadow(x: number, y: number, z: number, w: number, d: number) {
    shade.quad(
      new V(x - w, y, z - d),
      new V(x + w, y, z - d),
      new V(x + w, y, z + d),
      new V(x - w, y, z + d),
      0xffffff,
    )
  }
  const tile = texture(512, 512, (ctx) => {
    ctx.fillStyle = '#bcb8ae'
    ctx.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 8; j++) {
        const n = 224 + Math.floor(random() * 18)
        ctx.fillStyle = `rgb(${n},${n - 3},${n - 9})`
        ctx.fillRect(i * 128, j * 64, 126.8, 62.8)
      }
    for (let i = 0; i < 12000; i++) {
      ctx.fillStyle = random() < 0.5 ? '#4a3c2c11' : '#ffffff40'
      ctx.fillRect(random() * 512, random() * 512, 2, 2)
    }
  })
  const field = (x: number, y: number, z: number, w: number, d: number, color: number, size: number) => {
    paving.quad(
      new V(x, y, z),
      new V(x + w, y, z),
      new V(x + w, y, z + d),
      new V(x, y, z + d),
      color,
      0,
      0,
      w / size,
      d / size,
    )
  }
  field(-63, 0, -67, 108, 90, 0xd4d9da, 7.2)
  field(-7.1, 0.012, 15.5, 14.2, 13.2, 0xe7e6df, 2.88)
  shadow(-31, 0.022, 5, 35, 34)
  shadow(28, 0.022, 6.5, 32, 32)
  shadow(0, 0.024, 17, 12, 4.1)
  for (const [x, z] of [
    [30, -36],
    [19, -76],
    [-19, -56],
    [-40, -29],
  ]) {
    shadow(x, 0.052, z, 31, 32)
    lawn.cap(oval(x, z, 26.7, 26.7), 64, 0x739343, -0.04)
  }
  const asphalt = new Surfaces()
  const road: Loop = (t, y, off) => new V(104 * t - 52, y, 28.57 + off + 0.004 * (104 * t - 52) ** 2)
  asphalt.strip(road, 64, 0xc3ced7, 0, 0, 0, 27, 26, 7)
  const grit = texture(256, 256, (ctx) => {
    ctx.fillStyle = '#afb4bb'
    ctx.fillRect(0, 0, 256, 256)
    for (let j = 0; j < 26000; j++) {
      ctx.fillStyle = random() > 0.5 ? '#32486342' : '#ffffff63'
      ctx.fillRect(random() * 256, random() * 256, 1.2, 1.2)
    }
  })
  asphalt.mesh(scene, new THREE.MeshLambertMaterial({ map: grit }), false)
  for (const side of [-1, 1]) {
    const patch: Loop = (t, y, r) => {
      const x = 7.1 + t * 43
      return new V(side * x, y, 28.57 + r + 0.004 * x * x)
    }
    lawn.strip(patch, 32, 0x93a249, 0.036, 0.036, -13, 0)
  }
  // Pool and curving forecourt seen in the aerial panorama.
  const pool: Loop = (t, y, off) =>
    new V(68 + (14 + off) * cos(t * tau), y, -6 + (9.7 + off) * sin(t * tau) + 3.6 * cos(t * tau))
  borders.cap(pool, 64, 0xe1e3de, -0.018, 6.1)
  borders.strip(pool, 64, 0xebeae0, 0.12, 0.12, 0, 0.73)
  borders.strip(pool, 64, 0x818483, -0.028, 0.12, 0.73)
  borders.strip(pool, 64, 0x666a6b, 0, 0.12, 0)
  borders.cap(pool, 64, 0x303c3c, 0.05)
  for (let i = 0; i < 240; i++) {
    const t = random() * tau,
      r = Math.sqrt(random())
    borders.box(
      68 + r * 13 * cos(t),
      0.056,
      -6 + r * (9.3 * sin(t) + 3.6 * cos(t)),
      0.26,
      0.008,
      0.06,
      0x84969d,
    )
  }
  function path(points: number[][], w: number, y: number, color = 0xe3e4df) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new V(x, y, z)))
    const p: Loop = (t, h, side) => {
      const tangent = curve.getTangent(t)
      const v = curve.getPoint(t)
      return v.set(v.x + side * tangent.z, h, v.z - side * tangent.x)
    }
    borders.strip(p, 64, color, y, y, -w / 2, w / 2)
    return p
  }
  path(
    [
      [41, -14],
      [55, -14],
      [73, -6],
      [100, 1],
      [145, 4],
      [224, 6],
    ],
    12,
    -0.03,
  )
  path(
    [
      [35, 40],
      [61, 29],
      [65, 5],
      [63, -28],
      [57, -58],
      [46, -94],
      [28, -103],
      [-15, -90],
    ],
    6.3,
    -0.065,
  )
  path(
    [
      [36, 22],
      [53, 17],
      [58, 2],
      [65, -13],
    ],
    6.6,
    -0.045,
  )
  const canopy = path(
    [
      [64, 17],
      [78, 14],
      [92, 12],
      [107, 13],
    ],
    2.66,
    3.35,
    0xffffff,
  )
  for (let i = 0; i <= 8; i++) {
    const p = canopy(i / 8, 0, 0)
    borders.post(p.x, -0.4, p.z, 0.14, 3.8, 0.095, 0x565957, 6)
  }
  borders.strip(canopy, 32, 0xbec3c1, 3.12, 3.35, 1.33)
  borders.strip(canopy, 32, 0xbec3c1, 3.12, 3.35, -1.33)
  const ramp = path(
    [
      [82, -22],
      [89, -17],
      [94, -9],
    ],
    7,
    0.22,
    0xd5d3c9,
  )
  for (const s of [-3.46, 3.46]) borders.strip(ramp, 20, 0xffffff, -0.28, 0.39, s)
  borders.strip(ramp, 36, 0x63c8dc, 0.42, 2.1, -1.7, -1.42)
  borders.strip(ramp, 36, 0xe9edef, 2.11, 2.35, -1.42)
  path(
    [
      [-40, 55],
      [35, 48],
      [58, 57],
      [98, 38],
      [124, 47],
      [159, 23],
    ],
    2.45,
    -0.09,
    0xf5e8d7,
  )
  path(
    [
      [47, 32],
      [75, 35],
      [90, 25],
      [105, 31],
      [156, 9],
    ],
    2.19,
    -0.083,
    0xf5e8d7,
  )
  for (const [x, z] of [
    [53, 49],
    [86, 27],
    [112, 31],
  ]) {
    const pad = oval(x, z, 5.6, 5.6)
    borders.cap(pad, 36, 0xd2cfbd, -0.041)
    borders.strip(pad, 36, 0xfffbee, -0.032, -0.032, -0.93, 0)
  }
  paving.mesh(scene, new THREE.MeshLambertMaterial({ map: tile }), false)
  for (const z of [91, 174]) {
    borders.box(0, -0.45, z, 590, 0.31, 16, 0x687375)
    for (let i = -33; i <= 33; i++) borders.box(i * 8, -0.13, z, 3.8, 0.02, 0.2, 0xfff6d6)
    for (const edge of [-1, 1]) borders.box(0, -0.15, z + edge * 8.1, 590, 0.16, 1.1, 0xf8f1e3)
  }
  // Hints of the surrounding campus give the tower a scale reference.
  const track: Loop = (t, y, radius) => {
    const a = tau * t
    return new V(-144 + cos(a) * radius, y, sin(a) * radius + (t < 0.5 ? 34 : -34))
  }
  const stadium = new Surfaces()
  for (let side = 0; side < 2; side++) {
    const laneEnd: Loop = (t, y, r) => {
      const a = PI * (side + t)
      return new V(-144 + cos(a) * r, y, sin(a) * r + (side === 0 ? 34 : -34))
    }
    stadium.strip(laneEnd, 28, 0x397abc, -0.15, -0.15, 31, 40)
    for (let i = 0; i <= 7; i++) {
      const r = 31 + i * 1.28
      stadium.strip(laneEnd, 28, 0xb8ddf6, -0.125, -0.125, r, r + 0.1)
      stadium.box(-144 + (side ? 1 : -1) * r, -0.16, 0, 0.1, 0.035, 68, 0xb8ddf6)
    }
    stadium.box(-144 + (side ? 35.5 : -35.5), -0.23, 0, 9, 0.08, 68, 0x397abc)
    stadium.box(-144 + (side ? 24 : -24), -0.22, 0, 0.18, 0.05, 86, 0xf1f7db)
    stadium.box(-144, -0.22, side ? -43 : 43, 48, 0.05, 0.18, 0xf1f7db)
  }
  stadium.cap(track, 60, 0x66a84d, -0.25, 31)
  stadium.strip(oval(-144, 0, 8, 8), 36, 0xf1f7db, -0.17, -0.17, 0, 0.22)
  stadium.box(-144, -0.22, 0, 48, 0.05, 0.18, 0xf1f7db)
  stadium.mesh(scene, new THREE.MeshLambertMaterial(), false, false)

  const campus = new Surfaces()
  for (const [x, z, floors] of [
    [-260, -33, 4],
    [-216, 29, 3],
    [-26, 144, 4],
    [-97, 129, 3],
    [87, 139, 4],
  ]) {
    const w = 48,
      depth = 19,
      roof = floors * 4
    campus.box(x, -0.6, z, w, roof + 0.6, depth, 0x547686)
    for (let i = 0; i <= floors; i++) {
      campus.box(x, i * 4 - 0.44, z, w + 1.8, 0.75, depth + 1.8, 0xf9ead3)
    }
    for (let i = -8; i <= 8; i++) campus.box(x + i * 3, -0.5, z, 0.77, roof + 0.68, depth + 1.1, 0xcfa384)
    for (let i = -3; i <= 3; i++) campus.box(x, -0.44, z + i * 3, w + 1.1, roof + 0.58, 0.85, 0xdfb394)
    campus.box(x, roof + 0.34, z, w - 3, 0.1, depth - 3, 0xbfc7bc)
    campus.box(x - 11, roof + 0.44, z, 10, 1.26, 9.3, 0xf8f2e4)
    for (let i = 0; i < 6; i++) campus.box(x + 2 + 2 * i, roof + 0.45, z, 1.57, 0.61, 7, 0x56727b)
    shadow(x, -0.32, z, 42, 29)
  }
  campus.mesh(scene, new THREE.MeshLambertMaterial(), false, false)

  const bulb = new THREE.IcosahedronGeometry(1, 0)
  const part = bulb.attributes.position
  function bush(x: number, y: number, z: number, r: number, h: number, color: number) {
    const point = (k: number) => new V(x + part.getX(k) * r, y + h * part.getY(k), z + part.getZ(k) * r)
    for (let i = 0; i < part.count; i += 3) {
      trees.triangle(point(i), point(i + 1), point(i + 2), color)
    }
  }
  const greens = [0x367540, 0x76a33e, 0x4d8c41, 0x285f41, 0x6e933e]
  const green = () => greens[Math.floor(random() * greens.length)]

  // Each frond is folded along its midrib and bends under its own weight.
  const frond = texture(512, 128, (ctx) => {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, 512, 13)
    for (let i = 0; i < 34; i++) {
      ctx.beginPath()
      ctx.moveTo(i * 15 - 12, 0)
      ctx.lineTo(i * 15 + 8, 0)
      ctx.lineTo(i * 15 + 47, 116 + random() * 12)
      ctx.closePath()
      ctx.fill()
    }
  })
  function palm(x: number, y: number, z: number, h: number, radius: number, blades = 11) {
    if (h > 0.5) {
      shadow(x, y + 0.06, z, 3.35, 2.66)
      trees.post(x, y, z, 0.042 * h, h, 0.022 * h, 0xa08b69, 7)
      trees.post(x, y + h * 0.89, z, h * 0.024, h * 0.12, h * 0.044, 0x748234, 7)
    }
    for (let i = 0; i < blades; i++) {
      const a = i * 2.4 + random() * 0.4
      const level = i / blades
      const reach = radius * (0.43 + 0.64 * level) * (0.9 + 0.24 * random())
      const color = green()
      const tip = (t: number, side: number) => {
        const arc = radius * (1.83 * t - (0.76 + 1.82 * level) * t * t)
        const width = radius * 0.166 * sin(t * PI)
        return new V(
          x + t * reach * cos(a) + side * width * sin(a),
          y + h + arc - Math.abs(side) * width * 0.49,
          z + t * reach * sin(a) - side * width * cos(a),
        )
      }
      for (const s of [-1, 1])
        for (let j = 0; j < 5; j++) {
          const t = j / 5,
            u = (j + 1) / 5
          leaves.quad(tip(t, 0), tip(u, 0), tip(u, s), tip(t, s), color, t, 1, u, 0)
        }
    }
  }
  for (let i = 0; i < 56; i++) {
    palm(104 + (i % 8) * 5.12, -0.42, -18 - Math.floor(i / 8) * 5, 2.6 + random(), 2.25, 7)
  }
  for (const side of [-1, 1]) {
    for (const x of [side * 4.25, side * 5.68]) {
      const tall = Math.abs(x) > 5
      const height = tall ? 1.25 : 0.54,
        z = tall ? 20.21 : 20.9
      shadow(x, 0.039, z, 1.2, 1)
      trees.post(x, 0.018, z, tall ? 0.37 : 0.49, height, 0.65, 0xb1b7b2, 24)
      for (let i = 0; i < 28; i++) {
        const a = i * 2.4
        bush(x + 0.46 * cos(a), height + random() * 0.21, z + 0.46 * sin(a), 0.21, 0.17, green())
        if (!tall)
          bush(
            x + 0.26 * sin(a),
            height + 0.49 + random() * 0.23,
            z + 0.26 * cos(a),
            0.16,
            0.16,
            i % 3 ? 0xd54f76 : 0xe491a1,
          )
      }
      if (tall) {
        palm(x, height, z, 0.33, 1.44, 26)
        palm(x, height + 0.67, z, 0, 1.1, 16)
      }
    }
    for (let i = 0; i < 5; i++) {
      const x = side * (9 + i * 12)
      trees.post(x, -0.44, 59, 0.098, 5.37, 0.089, 0x475b5b)
      trees.post(x, 4.7, 59, 0.14, 0.64, 0.25, 0xfff9dd)
      trees.post(x, 5.34, 59, 0.32, 0.08, 0.25, 0x455857)
    }
  }

  // Tree canopy along the beach. Farther away use instanced crowns to keep
  // the angular silhouette without paying for individual palm leaflets.
  const grove = new THREE.InstancedMesh(bulb, new THREE.MeshLambertMaterial({ flatShading: true }), 1070)
  const node = new THREE.Object3D()
  const swatch = new THREE.Color()
  for (let i = 0; i < grove.count; i++) {
    const front = i < 510
    const x = random() * 540 - 270
    let z = front ? -123 + 26 * random() - 12 * sin(0.026 * x) : -70 + random() * 334
    if (!front && Math.abs(z - 91) < 15) z += 31
    if (!front && Math.abs(z - 174) < 15) z += 31
    const size = (front ? 1.55 : 2.7) + random() * (front ? 2.4 : 5.5)
    let tx = front ? x : (x < 0 ? -1 : 1) * (94 + Math.abs(x))
    if (!front && tx < -96 && tx > -193 && Math.abs(z) < 82) tx -= 102
    if (!front && tx > 85 && tx < 216 && Math.abs(z) < 70) tx += 148
    node.position.set(tx, size * 0.51, z)
    shadow(tx, -0.31, z, size * 1.56, size * 1.49)
    node.rotation.y = random() * tau
    node.scale.set(size * 1.1, size * 0.89, size)
    node.updateMatrix()
    grove.setMatrixAt(i, node.matrix)
    grove.setColorAt(i, swatch.setHex(i % 43 ? green() : 0xd9728d))
  }
  scene.add(grove)
  for (let i = -15; i <= 15; i++) palm(i * 12, -0.6, 73 + random() * 4, 7 + random() * 3, 3.3, 8)
  shade.mesh(
    scene,
    new THREE.MeshBasicMaterial({
      map: occlusion,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
    }),
    false,
    false,
  )
  lawn.mesh(scene, new THREE.MeshLambertMaterial(), false)
  borders.mesh(scene)
  trees.mesh(scene)
  leaves.mesh(scene, new THREE.MeshLambertMaterial({ map: frond, alphaTest: 0.31 }))
}

export function buildExterior(scene: THREE.Scene): void {
  let seed = 4815
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  scene.background = new THREE.Color(0xcce6f1)
  scene.fog = new THREE.FogExp2(0xc7e1eb, 0.00154)
  scene.add(new THREE.HemisphereLight(0xe2f2ff, 0xe2d6cb, 1.41))
  const sun = new THREE.DirectionalLight(0xfff4e1, 3.42)
  sun.position.set(-72, 136, 103)
  sun.target.position.set(0, 15, -20)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -98, right: 98, top: 107, bottom: -95, near: 10, far: 325 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00021
  sun.shadow.normalBias = 0.052
  sun.shadow.radius = 2.2
  sun.shadow.autoUpdate = false
  sun.shadow.needsUpdate = true
  scene.add(sun, sun.target)
  coast(scene, random)
  architecture(scene, random)
  gardens(scene, random)
}
