import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

import { BALL_RADIUS, HOOP } from '@/lib/basketball'
import { canvasTexture } from './kit'

// Static parts share a draw call, including the small fittings on the board.
function batch() {
  const parts: THREE.BufferGeometry[] = []
  function add(shape: THREE.BufferGeometry, color: string, x: number, y: number, z: number) {
    const tint = new THREE.Color(color)
    const rgb = new Float32Array(shape.attributes.position.count * 3)
    for (let n = 0; n < rgb.length; n += 3) tint.toArray(rgb, n)
    shape.setAttribute('color', new THREE.BufferAttribute(rgb, 3))
    parts.push(shape.translate(x, y, z))
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
    add(new THREE.BoxGeometry(w, h, d), color, x, y, z)
  }
  function rod(a: THREE.Vector3, b: THREE.Vector3, radius: number, color: string) {
    const axis = b.clone().sub(a)
    const shape = new THREE.CylinderGeometry(radius, radius, axis.length(), 5, 1, true)
    shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()))
    add(shape, color, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
  }
  function build(unlit = false) {
    const merged = mergeGeometries(parts)
    parts.forEach(p => p.dispose())
    parts.length = 0
    merged.deleteAttribute('uv')
    if (unlit) merged.deleteAttribute('normal')
    return new THREE.Mesh(merged, unlit ? new THREE.MeshBasicMaterial({ vertexColors: true }) :
      new THREE.MeshLambertMaterial({ vertexColors: true }))
  }
  return { add, box, rod, build }
}

function leather(ctx: CanvasRenderingContext2D) {
  const hide = ctx.createLinearGradient(0, 0, 0, 256)
  hide.addColorStop(0, '#e34d10')
  hide.addColorStop(0.5, '#ff812e')
  hide.addColorStop(1, '#e34d10')
  ctx.fillStyle = hide
  ctx.fillRect(0, 0, 512, 256)
  for (let i = 0; i < 256; i += 4) {
    for (let j = (i % 8) / 2; j < 512; j += 4) {
      ctx.fillStyle = '#8d2a1848'
      ctx.fillRect(j, i, 2, 2)
      ctx.fillStyle = '#ffdc983a'
      ctx.fillRect(j, i + 2, 2, 1)
    }
  }
  ctx.beginPath()
  ctx.moveTo(0, 128)
  ctx.lineTo(512, 128)
  for (const x of [128, 384]) {
    ctx.moveTo(x, 0)
    ctx.lineTo(x, 256)
  }
  for (const sign of [-1, 1]) {
    ctx.moveTo(0, 128 + sign * 82)
    for (let x = 0; x <= 512; x += 2) {
      ctx.lineTo(x, 128 + sign * (53 + 29 * Math.cos(x * Math.PI / 128)))
    }
  }
  ctx.strokeStyle = '#ffbb6c'
  ctx.lineWidth = 9
  ctx.stroke()
  ctx.strokeStyle = '#271717'
  ctx.lineWidth = 6.5
  ctx.stroke()
}

function basketball() {
  const map = canvasTexture(512, 256, leather)
  map.wrapS = THREE.RepeatWrapping
  return new THREE.Mesh(new THREE.SphereGeometry(BALL_RADIUS, 24, 16),
    new THREE.MeshPhongMaterial({ map, shininess: 23, specular: '#705040', emissive: '#4a1400' }))
}

// Bake reflections into the glass. Keep the shooter's rectangle dark and quiet.
function backboard(ctx: CanvasRenderingContext2D) {
  const { width, height } = ctx.canvas
  const tint = ctx.createLinearGradient(0, 0, 0, height)
  tint.addColorStop(0, '#467994d6')
  tint.addColorStop(0.55, '#122e46d8')
  tint.addColorStop(1, '#0a233edb')
  ctx.fillStyle = tint
  ctx.fillRect(0, 0, width, height)
  ctx.transform(1, 0, -0.45, 1, 0, 0)
  ctx.fillStyle = '#d1f8ff26'
  ctx.fillRect(49, 0, 28, height)
  ctx.fillRect(83, 0, 5, height)
  ctx.fillRect(242, 0, 41, height)
}

export function buildHoop() {
  const root = new THREE.Group()
  const { y, z, board, radius, tube } = HOOP
  const dark = '#0a253c', steel = '#336382', white = '#faffff', mint = '#47eccc'
  const { box, rod, add, build } = batch()
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  // Weighted base, padding, cantilever and the two rear stays.
  box(0, 0.21, -7.65, 1.24, 0.42, 1.38, dark)
  box(0, 0.47, -7.65, 1.10, 0.12, 1.20, steel)
  box(0, 1.39, -7.52, 0.48, 2.45, 0.58, dark)
  box(0, 1.24, -7.22, 0.47, 1.44, 0.08, '#166474')
  for (let i = -1; i <= 1; i++) {
    add(new THREE.BoxGeometry(0.047, 0.16, 0.018).rotateZ(-0.37), mint, i * 0.087, 1.23, -7.176)
  }
  for (const s of [-1, 1]) {
    box(0.20 * s, 1.24, -7.16, 0.022, 1.42, 0.035, mint)
    rod(v(0.13 * s, 2.08, -7.52), v(0.68 * s, 3.06, board - 0.10), 0.055, steel)
    rod(v(0.11 * s, 2.6, -7.52), v(0.78 * s, 3.62, board - 0.10), 0.035, dark)
  }
  box(0, 2.64, -6.94, 0.26, 0.19, 1.48, steel)
  rod(v(0, 1.75, -7.52), v(0, 2.62, board - 0.30), 0.09, dark)
  function outline(width: number, height: number, cy: number, depth: number, t: number, color: string) {
    for (const s of [-1, 1]) {
      box(0, cy + s * height / 2, depth, width + t, t, t, color)
      box(s * width / 2, cy, depth, t, height, t, color)
    }
  }
  outline(2.04, 1.29, 3.145, board - 0.05, 0.095, dark)
  box(0, 2.475, board - 0.035, 2.11, 0.10, 0.14, '#116f7b')
  // Keep the white target, edge tape and mounting plate fixed when the rim flexes.
  box(0, y - 0.025, board + 0.016, 0.30, 0.143, 0.038, '#b83616')
  outline(1.95, 1.2, 3.145, board, 0.043, white)
  outline(0.75, 0.51, 2.925, board, 0.046, white)
  box(0, 3.82, board + 0.012, 1.95, 0.031, 0.035, mint)
  for (const s of [-1, 1]) {
    for (const h of [2.67, 3.62]) box(s * 0.85, h, board, 0.036, 0.036, 0.025, '#b7d7e5')
    box(s * 0.89, 2.48, board + 0.041, 0.23, 0.056, 0.018, mint)
  }
  const frame = build()
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.25), new THREE.MeshBasicMaterial({
    map: canvasTexture(256, 160, backboard), transparent: true, depthWrite: false,
  }))
  glass.position.set(0, 3.145, board - 0.015)
  // Contrasting rim lip, and a real open cylinder of knotted diamond mesh.
  box(0, y - 0.02, board + 0.088, 0.24, 0.067, 0.12, '#e94313')
  const ring = new THREE.TorusGeometry(radius, tube, 10, 56).rotateX(Math.PI / 2)
  add(ring, '#ff4614', 0, y, z)
  const tint = ring.getAttribute('color')
  const shadow = new THREE.Color('#bc2710')
  for (let i = 0; i < tint.count; i++) {
    if (ring.getAttribute('normal').getY(i) < -0.4) tint.setXYZ(i, shadow.r, shadow.g, shadow.b)
  }
  add(new THREE.TorusGeometry(radius, tube * 0.44, 6, 48).rotateX(Math.PI / 2), '#ffbe4d', 0, y + tube * 0.72, z)
  const rim = build(true)
  // 把转轴移到篮圈与篮板的连接点，扣篮后前沿才会向下压。
  rim.geometry.translate(0, -y, -board)
  rim.position.set(0, y, board)
  const rows = [0.98, 0.87, 0.74, 0.62, 0.59, 0.65].map((r, row) =>
    Array.from({ length: 12 }, (_, i) => {
      const angle = (i + row * 0.5) * Math.PI / 6
      return v(Math.cos(angle) * radius * r, -row * 0.113, Math.sin(angle) * radius * r)
    }))
  for (let j = 0; j < rows.length - 1; j++) {
    for (let i = 0; i < 12; i++) {
      rod(rows[j][i], rows[j + 1][i], 0.010, white)
      rod(rows[j][i], rows[j + 1][(i + 11) % 12], 0.010, '#ccecf7')
    }
  }
  const net = build(true)
  // Anchor the top row rigidly to the breakaway rim. A single blended shape
  // stretches and flares only the hanging cords as the ball drops.
  const rest = net.geometry.getAttribute('position')
  const stretch = rest.clone()
  for (let i = 0; i < rest.count; i++) {
    const drop = rest.getY(i)
    const weight = THREE.MathUtils.smoothstep(-drop, 0.012, 0.45)
    stretch.setXYZ(i, rest.getX(i) * 0.24 * weight, drop * 0.52 * weight, (rest.getZ(i) * 0.24 + 0.08) * weight)
  }
  net.geometry.translate(0, -0.012, z - board)
  net.geometry.morphTargetsRelative = true
  net.geometry.morphAttributes.position = [stretch]
  net.updateMorphTargets()
  net.position.copy(rim.position)
  const ball = basketball()
  root.add(frame, glass, rim, net, ball)
  return {
    root, rim, net, ball,
    animateNet(angle: number, pull: number, force: number) {
      net.rotation.x = angle
      net.morphTargetInfluences![0] = pull * force
    },
    dispose() {
      root.removeFromParent()
      glass.material.map?.dispose()
      ball.material.map?.dispose()
      for (const item of [frame, glass, rim, net, ball]) {
        item.geometry.dispose()
        item.material.dispose()
      }
    },
  }
}
