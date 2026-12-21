import * as THREE from 'three'

import { HOOP, TWO_POINT_RADIUS } from '@/lib/basketball'
import { canvasTexture, FONT } from './kit'

type Paint = CanvasRenderingContext2D

// The floor drawing uses metres in the same X/Z coordinate system as shot scoring.
const END = -7
const SIDE = 6
const PAINT = 1.85
const FOUL = -2.48
const TAU = 2 * Math.PI

function randomSequence(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

function glow(c: Paint, x: number, y: number, w: number, h: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(w, h)
  const gradient = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  gradient.addColorStop(0, color)
  gradient.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = gradient
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}

// Rising sun and surf emblem. Shared by parquet and courtside displays.
function surf(c: Paint, x: number, y: number, scale: number) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  c.fillStyle = '#ffb75c'
  c.beginPath()
  c.arc(0, 0, 0.68, Math.PI, TAU)
  c.fill()
  for (let i = 0; i < 3; i++) {
    c.fillStyle = ['#f0fffa', '#64e5c9', '#3eb5c3'][i]
    c.beginPath()
    c.moveTo(-1, 0.11)
    c.bezierCurveTo(-0.31, -0.55, 0.19, 0.34, 1, -0.24)
    c.bezierCurveTo(0.37, 0.57, -0.2, -0.16, -1, 0.11)
    c.fill()
    c.translate(0, 0.24)
    c.scale(0.78, 0.88)
  }
  c.restore()
}

function courtFloor(c: Paint) {
  const random = randomSequence(96)
  c.scale(c.canvas.width / 16, c.canvas.height / 16)
  c.translate(8, 9.5)
  c.fillStyle = '#113549'
  c.fillRect(-8, -9.5, 16, 16)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '900 0.48px ' + FONT
  c.fillStyle = '#faffee'
  c.fillText('黎 安 校 际', -3.25, END - 0.71)
  c.font = 'italic 900 0.52px Arial, sans-serif'
  c.fillText("LI’AN    /    01", 3.25, END - 0.71)
  c.fillStyle = '#52d5c0'
  c.fillRect(-SIDE - 0.15, END - 0.15, 2.2, 0.07)
  c.fillRect(SIDE - 2.05, END - 0.15, 2.2, 0.07)

  // Irregular lengths, staggered end joints, directional grain, and thin bevels.
  c.save()
  c.beginPath()
  c.rect(-SIDE, END, SIDE * 2, 12)
  c.clip()
  c.fillStyle = '#b57844'
  c.fillRect(-SIDE, END, SIDE * 2, 12)
  for (let x = -SIDE; x < SIDE; x += 0.16) {
    for (let z = END - 1.7 * random(); z < 5;) {
      const length = 0.9 + random() * 1.75
      const shade = random()
      c.fillStyle = `hsl(${32 + random() * 5} 72% ${66 + shade * 12}%)`
      c.fillRect(x, z, 0.156, length - 0.007)
      c.fillStyle = '#ffe2b68c'
      c.fillRect(x, z, 0.011, length)
      for (let n = 0; n < 6; n++) {
        c.fillStyle = n % 2 ? '#ffeac931' : '#9555281c'
        c.fillRect(x + random() * 0.14, z + random() * length * 0.56, 0.004 + random() * 0.01, length * 0.44)
      }
      z += length
    }
  }
  c.beginPath()
  c.arc(HOOP.x, HOOP.z, TWO_POINT_RADIUS, 0, Math.PI)
  c.lineTo(-TWO_POINT_RADIUS, END)
  c.lineTo(TWO_POINT_RADIUS, END)
  c.fillStyle = '#fff6da3d'
  c.fill()
  const paint = c.createLinearGradient(0, END, 0, FOUL)
  paint.addColorStop(0, '#15495af5')
  paint.addColorStop(1, '#087789ee')
  c.fillStyle = paint
  c.fillRect(-PAINT, END, PAINT * 2, FOUL - END)
  // A tonal sunburst reads as court paint rather than another scoring line.
  c.save()
  c.beginPath()
  c.rect(-PAINT, END, PAINT * 2, FOUL - END)
  c.clip()
  c.translate(0, FOUL)
  c.fillStyle = '#89eade11'
  for (let n = 0; n < 18; n++) {
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(-5, 0)
    c.lineTo(-5, -0.34)
    c.fill()
    c.rotate(Math.PI / 18)
  }
  c.restore()
  c.fillStyle = '#50d5bd'
  for (const s of [-1, 1]) {
    c.fillRect(s * PAINT, END, -s * 0.09, FOUL - END)
    for (let n = 0; n < 4; n++) {
      c.fillStyle = '#fffef6'
      c.fillRect(s * PAINT, END + 1.1 + 0.81 * n, s * 0.23, n === 0 ? 0.24 : 0.055)
    }
    c.fillStyle = '#50d5bd'
  }
  c.beginPath()
  c.arc(0, FOUL, 1.42, 0, TAU)
  c.fillStyle = '#10394af5'
  c.fill()
  c.beginPath()
  c.arc(0, 5, 2.55, Math.PI, TAU)
  c.fillStyle = '#16485efa'
  c.fill()
  c.strokeStyle = '#63e0bf'
  c.lineWidth = 0.14
  c.stroke()
  surf(c, 0, 4.04, 1.32)
  const arc = (z: number, radius: number, from: number, to: number) => {
    c.beginPath()
    c.arc(0, z, radius, from, to)
    c.stroke()
  }
  c.lineWidth = 0.067
  c.strokeStyle = '#fffdf5'
  c.beginPath()
  c.moveTo(-1.42, FOUL)
  c.lineTo(-PAINT, FOUL)
  c.lineTo(-PAINT, END)
  c.lineTo(PAINT, END)
  c.lineTo(PAINT, FOUL)
  c.lineTo(1.42, FOUL)
  c.stroke()
  surf(c, 0, FOUL + 0.02, 1)
  arc(FOUL, 1.42, 0, Math.PI)
  c.setLineDash([0.27, 0.225])
  arc(FOUL, 1.42, Math.PI, TAU)
  c.setLineDash([])
  arc(HOOP.z, 1.03, 0, Math.PI)
  for (const s of [-1, 1]) {
    c.fillStyle = '#fffdf5'
    c.fillRect(1.03 * s - 0.0335, HOOP.z - 0.34, 0.067, 0.34)
  }
  // shotValue() awards three only beyond the outer edge of the white arc.
  const stripe = 0.086
  const lineRadius = TWO_POINT_RADIUS - stripe / 2
  c.strokeStyle = '#123348ab'
  c.lineWidth = stripe + 0.065
  arc(HOOP.z, lineRadius, 0, Math.PI)
  c.strokeStyle = '#ffffff'
  c.lineWidth = stripe
  arc(HOOP.z, lineRadius, 0, Math.PI)
  // Small three-point stencils appear on either wing as the camera follows.
  c.font = 'italic 900 0.27px Arial, sans-serif'
  c.fillStyle = '#143f53c9'
  for (const s of [-1, 1]) {
    c.save()
    c.translate(0, HOOP.z)
    c.rotate(s * 0.17)
    c.fillText('3 PT', 0, TWO_POINT_RADIUS + 0.34)
    for (const side of [-1, 1]) {
      c.fillRect(side * 0.38, TWO_POINT_RADIUS + 0.317, side * 0.18, 0.036)
    }
    c.restore()
  }
  c.restore()
  c.lineWidth = 0.07
  c.strokeStyle = '#fffdf5'
  c.strokeRect(-SIDE, END, SIDE * 2, 12)

  // Bake skylight, reflected glazing and contact shadows once; no shadow pass.
  const edge = c.createLinearGradient(0, -9.5, 0, 5)
  edge.addColorStop(0, '#051c32cb')
  edge.addColorStop(0.21, '#1b22421c')
  edge.addColorStop(0.51, '#ffefba08')
  edge.addColorStop(1, '#07223851')
  c.fillStyle = edge
  c.fillRect(-8, -9.5, 16, 16)
  for (const s of [-1, 1]) {
    glow(c, s * 4.3, -5.85, 3.8, 6, '#fff7db60')
    glow(c, s * 2.2, -6.9, 1.7, 1.1, '#86ffe652')
    for (let i = 0; i < 5; i++) glow(c, s * (2.7 + i * 0.7), -4.6, 0.41, 5, '#dcf6ff47')
    glow(c, s * 7.94, -1, 1.72, 11, '#051425d9')
    glow(c, s * 2.19, 1.32, 1.16, 7, '#fff4d54b')
  }
  c.save()
  c.transform(1, 0, -0.48, 1, 0, 0)
  for (let i = -5; i < 5; i++) {
    c.fillStyle = '#fff9d916'
    c.fillRect(i * 2, -8, 1.86, 14.5)
  }
  c.restore()
  // Shadow of the board, mounting arm and post on the lacquered paint.
  c.save()
  c.translate(0.08, -7.62)
  c.rotate(-0.18)
  c.fillStyle = '#001b3530'
  c.fillRect(-0.18, 0, 0.36, 1.72)
  c.fillRect(-1.04, 1.72, 2.08, 0.28)
  c.translate(0, 2.2)
  c.scale(1, 0.69)
  c.strokeStyle = '#001b352c'
  c.lineWidth = HOOP.tube * 2
  arc(0, HOOP.radius, 0, TAU)
  c.restore()
  glow(c, 0.27, -7.68, 1.4, 0.65, '#010e20d9')
  glow(c, 0.08, -7.62, 0.65, 0.28, '#001128e6')
}

// Coastal panorama on a single curved surface behind the open grandstand.
function coastline(c: Paint) {
  const { width, height } = c.canvas
  const random = randomSequence(42)
  const horizon = 238
  const sky = c.createLinearGradient(0, 0, 0, horizon)
  sky.addColorStop(0, '#2c80bd')
  sky.addColorStop(0.48, '#65c4ec')
  sky.addColorStop(1, '#fff5db')
  c.fillStyle = sky
  c.fillRect(0, 0, width, horizon)
  for (let i = 0; i < 28; i++) {
    const x = random() * width
    const y = 95 + random() * 105
    glow(c, x, y, 100, 16, '#fffcfbd6')
    for (let j = 0; j < 12; j++) {
      const r = random() * 12 + 4
      glow(c, x + random() * 105 - 52, y - 2 - r * 0.45, r * 2.2, r, '#fffdfaca')
    }
  }
  glow(c, width * 0.41, 154, 164, 138, '#fff2c7eb')
  for (let i = 0; i < 2; i++) {
    c.beginPath()
    c.moveTo(0, horizon)
    for (let x = 0; x <= width; x += 2) {
      const ridge = 19 * Math.sin(x / 52 + i) + 7 * Math.cos(x / 14 + i * 3) + 3 * Math.sin(x / 5)
      c.lineTo(x, horizon - 23 + i * 18 + ridge + random() * 3)
    }
    c.lineTo(width, horizon)
    c.fillStyle = i ? '#488e9c' : '#88bac9'
    c.fill()
  }
  const sea = c.createLinearGradient(0, horizon, 0, height)
  sea.addColorStop(0, '#398cae')
  sea.addColorStop(0.39, '#4cbfcb')
  sea.addColorStop(1, '#97decb')
  c.fillStyle = sea
  c.fillRect(0, horizon, width, height - horizon)
  for (let i = 0; i < 1450; i++) {
    c.fillStyle = random() > 0.5 ? '#fffcd965' : '#01639222'
    c.fillRect(random() * width, horizon + random() * 127, random() * 18, random() * 1.5)
  }
  for (let x = 24; x < width; x += 85 + random() * 195) {
    const y = horizon + random() * 24 + 5
    c.fillStyle = '#ffffed'
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x, y - 18)
    c.lineTo(x - 8, y)
    c.fill()
    c.fillRect(x - 11, y + 1, 14, 1.6)
  }
  // Layer palms in front of the water, with individual arcing fronds.
  for (let x = 45; x < width; x += 67 + random() * 144) {
    c.save()
    c.translate(x, 168 + random() * 75)
    c.rotate((random() - 0.5) * 0.44)
    c.strokeStyle = '#46666a'
    c.lineWidth = 7
    c.beginPath()
    c.moveTo(0, 0)
    c.quadraticCurveTo(-15, 78, 14, 238)
    c.stroke()
    for (let i = 0; i < 11; i++) {
      c.save()
      c.scale((i % 2 ? 1 : -1) * (0.54 + random() * 0.66), 1)
      c.rotate((i / 11) * 1.52 - 0.82)
      c.strokeStyle = i % 3 === 0 ? '#4f9074' : '#2b7166'
      c.lineWidth = 2.5
      c.beginPath()
      for (let j = 0; j < 24; j++) {
        const t = j / 24
        const y = -74 * t * (1 - t * 1.25)
        c.moveTo(t * 57, y)
        c.lineTo(t * 57 + 10, y + 8 + Math.sin(Math.PI * t) * (random() * 8 + 4))
      }
      c.stroke()
      c.restore()
    }
    c.restore()
  }
}

function sideline(c: Paint) {
  const { width, height } = c.canvas
  const sky = c.createLinearGradient(0, 0, width, 0)
  sky.addColorStop(0, '#137582')
  sky.addColorStop(0.5, '#0c2841')
  sky.addColorStop(1, '#137582')
  c.fillStyle = sky
  c.fillRect(0, 0, width, height)
  c.fillStyle = '#65dfca'
  c.fillRect(0, 0, width, 3)
  c.fillRect(0, height - 3, width, 3)
  c.font = 'italic 900 36px Arial, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  for (const x of [128, width - 128]) {
    c.fillStyle = '#f4fff5'
    c.fillText("LI’AN", x, height * 0.52)
    for (const s of [-1, 1]) {
      c.save()
      c.translate(x + s * 81, 0)
      c.transform(1, 0, -0.4, 1, height * 0.2, 0)
      c.fillStyle = '#7cf9d5'
      for (let n = -1; n <= 1; n++) c.fillRect(n * 12 - 4, 12, 7, height - 24)
      c.restore()
    }
  }
  surf(c, width / 2, height / 2, height * 0.59)
}

// One instanced draw for the entire frame, seating, canopy and railings.
function grandstand() {
  const parts: [THREE.Matrix4, THREE.Color][] = []
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: string, roll = 0) => {
    const transform = new THREE.Matrix4().makeRotationZ(roll)
    transform.scale(new THREE.Vector3(w, h, d)).setPosition(x, y, z)
    parts.push([transform, new THREE.Color(color)])
  }
  const steel = '#28526b'
  const dark = '#102b40'
  const silver = '#d3e3dc'
  const mint = '#82ffda'
  // Dark seats frame the bright rim and net against the open bay.
  const spine = 2.65
  for (let row = 0; row < 8; row++) {
    const z = -10 - row * 0.62
    const y = 0.44 + row * 0.405
    box(0, y / 2, z, spine * 2, y, 0.62, dark)
    for (let k = -4; k <= 4; k++) {
      const tone = ['#1a455a', '#1e4f68', '#205d73'][(k * k + row) % 3]
      box(k * 0.56, y + 0.20, z, 0.47, 0.079, 0.39, '#102e45')
      box(k * 0.56, y + 0.36, z - 0.19, 0.47, 0.37, 0.095, tone)
      box(k * 0.56, y + 0.56, z - 0.20, 0.41, 0.06, 0.095, '#347292')
    }
  }
  box(0, 0.44, -9.46, 16.2, 0.88, 0.42, dark)
  box(0, 0.91, -9.46, 16.2, 0.05, 0.47, '#63969d')
  for (const s of [-1, 1]) {
    // Side wings and safety rails along the open air terrace.
    box(s * 8.18, 0.47, -1.4, 0.38, 0.94, 16.3, dark)
    box(s * 8.13, 0.96, -1.4, 0.36, 0.06, 16.3, mint)
    for (let i = 0; i < 3; i++) {
      box(s * 5.54, 1.04 + i * 0.24, -10, 5.6, 0.036, 0.05, silver)
      box(s * 8.33, 1.04 + i * 0.24, -2, 0.05, 0.036, 16, silver)
    }
    for (let i = 0; i < 5; i++) {
      box(s * (2.76 + i * 1.37), 0.8, -10, 0.054, 1.55, 0.06, steel)
      box(s * 8.33, 0.8, i * 3.2 - 8, 0.06, 1.55, 0.06, steel)
    }
    // Uprights and diagonal braces, leaving the horizon visible on both wings.
    for (let i = 0; i < 4; i++) {
      const z = i * 5 - 10.5
      box(s * 8.55, 3.9, z, 0.37, 7.8, 0.49, steel)
      box(s * 8.36, 3.8, z, 0.045, 7.6, 0.22, silver)
      box(s * 7.17, 6.29, z, 0.25, 4.05, 0.32, steel, s * 0.76)
      box(s * 7.17, 6.28, z + 0.17, 0.05, 4.05, 0.04, mint, s * 0.76)
    }
    box(s * (spine + 0.12), 3.8, -14.75, 0.21, 7.6, 0.32, dark)
    box(s * spine, 3.8, -14.73, 0.04, 7.6, 0.23, mint)
  }
  box(0, 5.36, -14.94, 2 * spine, 4.49, 0.19, dark)
  for (let i = -8; i <= 8; i++) box(i * 0.3, 5.36, -14.8, 0.07, 4.49, 0.08, steel)
  for (let i = 0; i < 8; i++) {
    const z = i * 2.9 - 14
    box(0, 7.88, z, 18, 0.16, 2.85, '#45697a')
    box(0, 7.63, z + 1.38, 18, 0.41, 0.23, dark)
    for (const x of [-5.5, 0, 5.5]) box(x, 7.4, z + 1.38, 3.55, 0.05, 0.12, '#fffbe2')
  }

  const cube = new THREE.BoxGeometry()
  const normal = cube.getAttribute('normal')
  const position = cube.getAttribute('position')
  const colors = []
  for (let i = 0; i < normal.count; i++) {
    const light = 0.62 + position.getY(i) * 0.59 - normal.getX(i) * 0.18 + normal.getZ(i) * 0.08
    colors.push(light, light, light)
  }
  cube.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  const mesh = new THREE.InstancedMesh(cube, new THREE.MeshBasicMaterial({ vertexColors: true }), parts.length)
  parts.forEach(([matrix, color], i) => {
    mesh.setMatrixAt(i, matrix)
    mesh.setColorAt(i, color)
  })
  return mesh
}

export function buildArena() {
  const root = new THREE.Group()
  const stand = grandstand()
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({
    map: canvasTexture(1536, 1536, courtFloor),
  }))
  floor.rotation.x = -Math.PI / 2
  floor.position.z = -1.5
  const view = new THREE.Mesh(
    new THREE.CylinderGeometry(24, 24, 18, 48, 1, true, Math.PI / 3, Math.PI * 4 / 3),
    new THREE.MeshBasicMaterial({ map: canvasTexture(2048, 384, coastline), side: THREE.BackSide }),
  )
  view.position.y = 3.9
  const led = canvasTexture(640, 64, sideline)
  led.wrapS = THREE.RepeatWrapping
  led.repeat.x = 2
  const display = new THREE.Mesh(new THREE.PlaneGeometry(16, 0.76), new THREE.MeshBasicMaterial({ map: led }))
  display.position.set(0, 0.455, -9.23)
  root.add(floor, stand, view, display)
  return {
    root,
    dispose() {
      root.removeFromParent()
      stand.dispose()
      for (const mesh of [stand, floor, view, display]) {
        mesh.material.map?.dispose()
        mesh.material.dispose()
        mesh.geometry.dispose()
      }
    },
  }
}
