import * as THREE from 'three'

import {
  BALL_RADIUS, DRIBBLE_BALL, HOOP, READY_BALL, finishCarry, finishHand, finishReach,
  finishRelease, finishTravel, moveDuration, type Ball, type CourtPlayer, type Finish,
} from '@/lib/basketball'
import { HAIR_COLORS, SKINS, colorOf, type Figure } from '@/lib/figure'
import { ROSTER } from './basketball-roster'
import { canvasTexture, shade } from './kit'

export type AthletePose = {
  pose: CourtPlayer
  ball: Ball | null
  blocked: boolean
  moving: boolean
  offense: boolean
  charging: boolean
  /** 出手后的秒数，球在手中时为 null */
  flight: number | null
  /** 0–1 的封盖跳高，以及球员局部坐标系中的横向、前进速度 */
  block?: number
  strafe?: number
  forward?: number
}

const white = '#fffcf0'
const ink = '#142638'
const down = new THREE.Vector3(0, -1, 0)
const curlAxis = new THREE.Vector3(1, 0, 0)
const { smoothstep, lerp } = THREE.MathUtils

// 起跳高度、滞空时长、落脚前移和出手后的手臂停留。正值向前，负值后仰。
const jumpShots = {
  sniper: { height: 0.195, duration: 0.37, drift: 0.17, hold: 0.59, roll: 0.10 },
  handle: { height: 0.274, duration: 0.46, drift: -0.055, hold: 0.31, roll: 0.23 },
  power:  { height: 0.235, duration: 0.41, drift: 0.05, hold: 0.35, roll: 0.04 },
  guard:  { height: 0.286, duration: 0.47, drift: 0.03, hold: 0.49, roll: 0.085 },
}

function teamKit(home: boolean) {
  return home
    ? { base: white, shorts: '#103753', print: '#005369', piping: '#16cbba' }
    : { base: '#f04b2e', shorts: '#d03324', print: white, piping: '#ffbd56' }
}

type Kit = ReturnType<typeof teamKit>

// 正背面共用一张环绕球衣的图集。最下面一行留白，肤色、发型和鞋袜直接走顶点色。
function jersey({ base, print, piping }: Kit) {
  return canvasTexture(512, 256, c => {
    c.fillStyle = 'white'
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = base
    c.fillRect(0, 0, 512, 226)
    c.fillStyle = piping
    c.fillRect(0, 197, 512, 6)
    c.fillStyle = print
    c.fillRect(0, 206, 512, 12)
    for (const x of [0, 256, 512]) {
      c.fillStyle = print
      c.beginPath()
      c.moveTo(x - 32, 0)
      c.lineTo(x + 32, 0)
      c.lineTo(x + 12, 218)
      c.lineTo(x - 12, 218)
      c.fill()
      c.fillStyle = piping
      c.fillRect(x - 8, 0, 16, 218)
    }
    c.textAlign = 'center'
    c.lineJoin = 'round'
    for (const x of [128, 384]) {
      c.beginPath()
      c.arc(x, 0, x === 128 ? 48 : 34, 0, Math.PI)
      c.lineWidth = 10
      c.strokeStyle = print
      c.stroke()
      c.fillStyle = print
      c.font = 'bold 22px Arial, sans-serif'
      c.fillText("L I ' A N", x, 75)
    }
  })
}

function printNumber(map: THREE.Texture, kit: Kit, number: string) {
  const c = (map.image as HTMLCanvasElement).getContext('2d')!
  c.font = '900 128px Arial, sans-serif'
  for (const x of [128, 384]) {
    c.fillStyle = kit.base
    c.fillRect(x - 80, 80, 160, 117)
    c.strokeStyle = kit.piping
    c.lineWidth = 8
    c.strokeText(number, x, 183, 124)
    c.fillStyle = c.strokeStyle = kit.print
    c.lineWidth = 3
    c.strokeText(number, x, 183, 124)
    c.fillText(number, x, 183, 124)
  }
  map.needsUpdate = true
}

type Ring = [y: number, radius: number, depth?: number, z?: number, x?: number]

// 每个椭圆截面在所属关节的局部空间生成。零姿态绑定后整名球员只需一次绘制。
class AthleteGeometry {
  bones: THREE.Bone[] = []
  private positions: number[] = []
  private uvs: number[] = []
  private indices: number[] = []
  private colors: number[] = []
  private joints: number[] = []
  private weights: number[] = []

  bone() {
    const bone = new THREE.Bone()
    this.bones.push(bone)
    return bone
  }

  shape(bone: THREE.Bone, color: string, rings: Ring[], n = 10, jersey = false) {
    const tint = new THREE.Color(color)
    const id = this.bones.indexOf(bone)
    const size = jersey ? n + 1 : n
    for (let i = 0; i < rings.length; i++) {
      const [y, radius, depth = radius, z = 0, x = 0] = rings[i]
      const start = this.positions.length / 3
      for (let j = 0; j < size; j++) {
        const angle = Math.PI * (2 * j / n - 0.5)
        this.positions.push(x + Math.sin(angle) * radius, y, z + Math.cos(angle) * depth)
        this.colors.push(tint.r, tint.g, tint.b)
        this.joints.push(id, 0, 0, 0)
        this.weights.push(1, 0, 0, 0)
        if (jersey) this.uvs.push(j / n, 0.14 + 0.86 * (y - 0.015) / 0.58)
        else this.uvs.push(0.5, 0.05)
        if (i && j < n) {
          const u = start + j
          const v = start + (j + 1) % size
          this.indices.push(u - size, v - size, u, u, v - size, v)
        }
      }
    }
  }

  oval(bone: THREE.Bone, color: string, x: number, y: number, z: number,
       rx: number, ry: number, rz: number, tilt = 0, n = 8) {
    const rings: Ring[] = []
    const steps = Math.max(5, n / 2)
    for (let i = 0; i <= steps; i++) {
      const radius = Math.sin(Math.PI * i / steps)
      const h = -Math.cos(Math.PI * i / steps)
      rings.push([y + h * ry, rx * radius, rz * radius, z, x + h * tilt])
    }
    this.shape(bone, color, rings, n)
  }

  build(kit: Kit) {
    const geometry = new THREE.BufferGeometry()
    geometry.setIndex(this.indices)
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2))
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.joints, 4))
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.weights, 4))
    geometry.computeVertexNormals()
    const map = jersey(kit)
    const material = new THREE.MeshLambertMaterial({ map, vertexColors: true })
    const mesh = new THREE.SkinnedMesh(geometry, material)
    mesh.add(...this.bones)
    mesh.bind(new THREE.Skeleton(this.bones))
    // 包住扣篮和封盖的最高点，避免首次渲染遍历所有蒙皮顶点。
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 1.83)
    return mesh
  }
}

function face(g: AthleteGeometry, f: Figure | null, skin: string, kit: Kit) {
  const head = g.bone()
  const hair = f ? colorOf(HAIR_COLORS, f.hairColor) : '#302736'
  const style = f?.hair ?? 'crop'
  const dark = shade(hair, 0.58)
  g.shape(head, skin, [
    [-0.17, 0, 0, 0.045], [-0.154, 0.073, 0.092, 0.042], [-0.1, 0.122, 0.135, 0.016],
    [-0.034, 0.143, 0.157], [0.055, 0.146, 0.154], [0.123, 0.12, 0.131], [0.161, 0.07], [0.176, 0],
  ], 18)
  const eyelid = f?.eyes === 'sleepy' || f?.eyes === 'smile'
  for (const s of [-1, 1]) {
    g.oval(head, skin, s * 0.144, -0.032, -0.004, 0.026, 0.043, 0.028)
    g.oval(head, '#291d28', s * 0.059, -0.025, 0.143, 0.019, eyelid ? 0.008 : 0.026, 0.012)
    if (!eyelid) g.oval(head, white, s * 0.057, -0.015, 0.153, 0.006, 0.006, 0.004)
    g.oval(head, shade(hair, 0.38), s * 0.061, 0.017, 0.142, 0.029, 0.009, 0.01, s * 0.016)
    if (f?.accessory === 'glasses') {
      for (const h of [-1, 1]) g.oval(head, ink, s * 0.06, -0.023 + h * 0.035, 0.157, 0.06, 0.006, 0.005)
      g.oval(head, ink, s * 0.112, -0.022, 0.156, 0.006, 0.038, 0.004)
    }
  }
  g.oval(head, shade(skin, 0.91), 0, -0.064, 0.151, 0.017, 0.021, 0.018)
  g.oval(head, shade(skin, 0.36), 0, -0.106, 0.149, 0.033, 0.005, 0.005)
  if (f?.beard && f.beard !== 'none') {
    g.oval(head, dark, 0, -0.091, 0.151, 0.051, 0.011, 0.005)
    if (f.beard === 'goatee' || f.beard === 'full') g.oval(head, dark, 0, -0.143, 0.085, 0.077, 0.04, 0.061)
  }
  if (style !== 'bald') {
    g.oval(head, dark, 0, 0.025, -0.045, 0.158, 0.166, 0.148, 0, 16)
    g.oval(head, hair, 0, 0.116, -0.005, 0.162, 0.099, 0.171, 0, 16)
    if (style === 'afro' || style === 'dreads') {
      const curls = style === 'afro'
      for (let j = 0; j < 15; j++) {
        const a = Math.PI * 2 * j / 15
        const front = Math.max(0, Math.cos(a))
        g.oval(head, j % 3 ? hair : dark, 0.16 * Math.sin(a), 0.05 + 0.074 * front,
          0.16 * Math.cos(a) - 0.024, curls ? 0.079 : 0.036, curls ? 0.095 : 0.18 - 0.11 * front, curls ? 0.082 : 0.042)
      }
    } else if (style === 'high-pony' || style === 'low-pony' || style === 'top-bun' || style === 'twintails') {
      const h = style === 'low-pony' ? -0.062 : 0.133
      if (style === 'top-bun') g.oval(head, hair, 0, 0.227, -0.087, 0.078, 0.082, 0.079, 0, 12)
      else for (const s of style === 'twintails' ? [-1, 1] : [0]) {
        g.oval(head, kit.piping, s * 0.14, h, -0.163, 0.061, 0.06, 0.061)
        g.oval(head, hair, s * 0.2, h - 0.14, -0.219, 0.056, 0.193, 0.068, -s * 0.045, 12)
      }
    } else if (f?.gender === '女') {
      const long = style === 'straight' || style === 'layered'
      const fluffy = style === 'layered' || style === 'fluffy'
      g.oval(head, dark, 0, long ? -0.095 : -0.022, -0.112, 0.152, long ? 0.232 : 0.164, 0.082, 0, 12)
      for (const s of [-1, 1]) g.oval(head, hair, s * 0.131, long ? -0.095 : -0.034, -0.016,
        fluffy ? 0.079 : 0.058, long ? 0.241 : 0.154, 0.139, fluffy ? s * 0.019 : -s * 0.016, 12)
    } else {
      const spiky = style === 'spiky'
      for (let i = -2; i <= 2; i++) {
        const tilt = style === 'center' ? -i * 0.022 : 0.045
        const y = (style === 'slick' ? 0.166 : 0.131) - Math.abs(i) * 0.011
        g.oval(head, i % 2 ? hair : shade(hair, 1.15), 0.052 * i, y, 0.11 - i * i * 0.014,
          0.051, spiky ? 0.111 : 0.081, 0.063, tilt)
      }
    }
  }
  g.shape(head, kit.print, [[0.038, 0.165, 0.18, -0.012], [0.066, 0.167, 0.183, -0.012]], 20)
  g.shape(head, kit.piping, [[0.066, 0.167, 0.183, -0.012], [0.076, 0.166, 0.183, -0.012]], 20)
  return head
}

function limbs(g: AthleteGeometry, s: number, skin: string, kit: Kit) {
  const thigh = g.bone(), calf = g.bone(), foot = g.bone()
  const upper = g.bone(), lower = g.bone(), hand = g.bone()
  const trim = kit.print === white ? white : kit.piping
  g.oval(thigh, skin, 0, -0.328, 0, 0.081, 0.143, 0.087, 0, 12)
  g.shape(thigh, kit.shorts, [
    [-0.293, 0.101, 0.119], [-0.23, 0.107, 0.125], [-0.081, 0.113, 0.138], [0.021, 0.088, 0.108], [0.049, 0],
  ], 12)
  g.shape(thigh, trim, [[-0.314, 0.104, 0.12], [-0.292, 0.102, 0.119]], 12)
  g.shape(thigh, ink, [[-0.333, 0.045], [-0.319, 0.104, 0.121], [-0.314, 0.104, 0.12]], 12)
  g.oval(thigh, trim, 0.103 * s, -0.142, 0, 0.012, 0.155, 0.026)
  g.shape(calf, skin, [
    [-0.385, 0.047], [-0.243, 0.063, 0.063, -0.012], [-0.132, 0.074, 0.079, -0.012],
    [-0.053, 0.067, 0.073], [0, 0.067, 0.078], [0.052, 0.056], [0.074, 0],
  ])
  g.shape(calf, white, [[-0.413, 0.05], [-0.283, 0.065, 0.067, -0.009], [-0.23, 0.07, 0.07, -0.012]])
  g.shape(calf, kit.shorts, [[-0.267, 0.069, 0.069, -0.01], [-0.25, 0.07, 0.07, -0.011]])
  // 鞋底、鞋面、侧面支撑、脚后跟和鞋带分别适应不同朝向。
  g.shape(foot, ink, [[-0.102, 0, 0, 0.052], [-0.101, 0.079, 0.148, 0.052], [-0.09, 0.083, 0.153, 0.052]], 14)
  g.shape(foot, white, [[-0.09, 0.083, 0.153, 0.052], [-0.065, 0.083, 0.155, 0.054], [-0.051, 0.072, 0.14, 0.054]], 14)
  g.shape(foot, kit.shorts, [
    [-0.064, 0.081, 0.152, 0.053], [-0.031, 0.077, 0.141, 0.048],
    [-0.009, 0.074, 0.097, 0.013], [0.039, 0.069, 0.078], [0.046, 0.037],
  ], 14)
  g.oval(foot, kit.piping, s * 0.072, -0.04, 0.036, 0.011, 0.019, 0.073)
  g.oval(foot, trim, 0, -0.011, -0.084, 0.04, 0.051, 0.013)
  for (let j = 0; j < 3; j++) g.oval(foot, white, 0, 0.018 - 0.018 * j, 0.093 + j * 0.023, 0.041, 0.007, 0.011)

  g.shape(upper, skin, [
    [-0.33, 0.035], [-0.303, 0.056], [-0.185, 0.068], [-0.11, 0.077],
    [-0.022, 0.083], [0.036, 0.07], [0.067, 0.041], [0.077, 0],
  ])
  g.shape(lower, s < 0 ? skin : ink, [
    [-0.29, 0.032], [-0.224, 0.042], [-0.096, 0.063], [-0.038, 0.066], [0.023, 0.056], [0.055, 0],
  ])
  g.shape(lower, s < 0 ? kit.print : trim, [[-0.263, 0.044], [-0.209, 0.047]])
  g.shape(lower, kit.piping, [[-0.224, 0.048], [-0.212, 0.048]])
  g.oval(hand, skin, 0, -0.028, 0, 0.047, 0.079, 0.033)
  g.oval(hand, skin, s * -0.041, -0.037, 0.009, 0.015, 0.04, 0.016, s * 0.017)
  const fingers = g.bone()
  for (let j = 0; j < 4; j++) {
    g.oval(fingers, skin, 0.022 * (j - 1.5), -0.026, 0.006, 0.013, 0.048 - Math.abs(j - 1) * 0.006, 0.013, 0.006 * (1.5 - j))
  }
  return { s, thigh, calf, foot, upper, lower, hand, fingers }
}

export function buildAthlete(figure: Figure | null, home: boolean) {
  const skin = figure ? colorOf(SKINS, figure.skin) : '#de9b6b'
  const kit = teamKit(home)
  const g = new AthleteGeometry()
  const core = g.bone()
  const head = face(g, figure, skin, kit)
  const sides = [-1, 1].map(s => limbs(g, s, skin, kit))
  g.shape(core, kit.shorts, [[-0.141, 0.08], [-0.081, 0.194, 0.137], [0.073, 0.18, 0.13]], 16)
  g.shape(core, '#ffffff', [
    [0.015, 0.196, 0.141], [0.081, 0.186, 0.139], [0.12, 0.193, 0.142], [0.21, 0.176, 0.132],
    [0.332, 0.205, 0.146], [0.429, 0.231, 0.155], [0.512, 0.22, 0.126], [0.55, 0.184, 0.111],
    [0.595, 0.089, 0.092],
  ], 24, true)
  g.shape(core, skin, [[0.554, 0.11], [0.597, 0.093], [0.631, 0.071], [0.712, 0.078]], 14)
  const mesh = g.build(kit)
  const root = new THREE.Group()
  root.add(mesh)

  // 双段反解，肘朝外、膝朝前。所有关节均使用球员局部坐标，转身不影响运球手和脚底。
  const axis = new THREE.Vector3(), hinge = new THREE.Vector3(), target = new THREE.Vector3()
  const curl = new THREE.Quaternion()
  const ballAnchor = new THREE.Vector3(DRIBBLE_BALL.x, DRIBBLE_BALL.y, DRIBBLE_BALL.z)
  function chain(start: THREE.Bone, mid: THREE.Bone, end: THREE.Bone, a: number, b: number) {
    axis.subVectors(end.position, start.position)
    const length = Math.max(0.001, axis.length())
    axis.divideScalar(length)
    const center = (length * length + a * a - b * b) / (2 * length)
    const radius = Math.sqrt(Math.max(0, a * a - center * center))
    hinge.addScaledVector(axis, -hinge.dot(axis)).normalize()
    mid.position.copy(start.position).addScaledVector(axis, center).addScaledVector(hinge, radius)
    start.quaternion.setFromUnitVectors(down, axis.subVectors(mid.position, start.position).normalize())
    mid.quaternion.setFromUnitVectors(down, axis.subVectors(end.position, mid.position).normalize())
    const stretch = Math.max(1, length / (a + b))
    start.scale.y = mid.scale.y = stretch
  }

  function arm(side: typeof sides[number], bend: number) {
    const { upper, lower, hand, fingers } = side
    // 跑动和转体时先约束腕点到最大臂展，避免反解把前臂拉成长条。
    axis.subVectors(hand.position, upper.position)
    if (axis.lengthSq() > 0.608 ** 2) hand.position.copy(upper.position).addScaledVector(axis, 0.608 / axis.length())
    chain(upper, lower, hand, 0.309, 0.28)
    fingers.position.set(0, -0.074, 0).applyQuaternion(hand.quaternion).add(hand.position)
    fingers.quaternion.copy(hand.quaternion).multiply(curl.setFromAxisAngle(curlAxis, bend))
  }

  let blockedAt = -1
  // 单脚起跳。球与腕点共用物理层的轨迹，离手后只做随挥，不再追着飞出去的球。
  function layup(p: CourtPlayer, kind: Finish, t: number, blocked: boolean) {
    const release = finishRelease(kind)
    const reverse = kind === 'reverse'
    const double = reverse || kind === 'clutch'
    const floater = kind === 'floater'
    const reach = kind === 'reach'
    const endHand = finishHand(kind, p)
    if (blocked && blockedAt < 0) blockedAt = Math.min(t, release)
    const carryTime = blocked ? blockedAt : Math.min(t, release)
    const u = carryTime / release
    const distance = Math.hypot(HOOP.x - p.x, HOOP.z - p.z)
    const takeoff = double ? 0.125 : 0.105
    const landing = blocked ? 0.84 : release + (double ? 0.32 : 0.345)
    const phase = THREE.MathUtils.clamp((t - takeoff) / (landing - takeoff), 0, 1)
    const air = 4 * phase * (1 - phase)
    const plant = smoothstep(t, 0, takeoff) * (1 - smoothstep(t, takeoff, takeoff + 0.115))
    const sink = smoothstep(t, landing - 0.04, landing + 0.068) * (1 - smoothstep(t, landing + 0.068, landing + 0.26))
    const returnAt = blocked ? 0.98 : 1.77
    const retreat = smoothstep(t, blocked ? 0.68 : landing - 0.06, returnAt)
    const backStep = Math.sin(retreat * 2 * Math.PI)
    const ball = finishCarry(kind, carryTime, p)
    const releaseBlend = blocked ? 0 : smoothstep(t, release, release + 0.15)
    const grip = 1 - (blocked ? smoothstep(t, blockedAt, blockedAt + 0.17) :
      smoothstep(t, release + 0.105, landing + 0.045))
    const transfer = double ? smoothstep(u, 0.49, 0.83) : 0
    const side = lerp(p.hand, endHand, transfer)
    const tuck = double ? Math.sin(Math.PI * transfer) : 0
    const send = smoothstep(u, double ? 0.70 : 0.45, 1)
    const twist = (reverse ? 1.12 : double ? 0.68 : 0.36) * side
    const lift = air * (double ? 0.68 : reach ? 0.755 : floater ? 0.57 : 0.55)
    const y = 0.847 + lift - 0.112 * plant - 0.145 * sink
    const lean = 0.085 * side * air + 0.042 * p.hand * plant
    mesh.position.z = (finishTravel(kind, distance) * finishReach(kind, carryTime)
      + 0.24 * smoothstep(t, release, landing)) * (1 - retreat)
    core.position.set(lean, y, -0.052 + 0.064 * air)
    core.rotation.set(0.14 + plant * 0.22 + 0.27 * sink + 0.32 * tuck - 0.23 * air,
      -twist * air - 0.13 * backStep, side * air * (reverse ? 0.31 : 0.17) - 0.14 * side * tuck)
    head.position.set(0, 0.757, 0.025).applyQuaternion(core.quaternion).add(core.position)
    head.rotation.set(-0.15 - 0.36 * air + 0.19 * sink, core.rotation.y * 0.29, core.rotation.z * 0.42)

    for (const part of sides) {
      const { s, thigh, calf, foot, upper, hand } = part
      // 第一步提同侧膝，收球后空中剪腿，落地后分两步卸力。
      const lead = (1 + s * side) / 2
      const kick = air * (lead - 0.5) * (double ? 0.88 : 0.76)
      const step = Math.max(0, s * backStep)
      thigh.position.set(lean + s * 0.1, y, core.position.z)
      foot.position.set(s * (0.18 + 0.08 * sink + 0.11 * air) + twist * 0.16 * air,
        0.102 + lift + air * (0.255 + 0.099 * lead + 0.065 * tuck) + step * 0.135,
        -s * 0.074 + kick - air * 0.086 - p.hand * s * 0.18 * plant + s * 0.21 * backStep)
      foot.rotation.set(air * (1.02 - 0.81 * lead) + 0.32 * step, s * 0.15 - twist * 0.34 * air, 0)
      hinge.set(s * 0.24 - twist * 0.5 * air, 0, 1)
      chain(thigh, calf, foot, 0.404, 0.403)

      // 拉杆在最低处双手交接，辅助手随后向外摆开维持平衡。
      const carry = double ? s === p.hand ? 1 - smoothstep(u, 0.64, 0.79) :
        smoothstep(u, 0.52, 0.655) : s === p.hand ? 1 : 0
      const hold = grip * carry
      upper.position.set(0.223 * s * core.scale.x, 0.487 + 0.053 * send * hold, 0.043 * hold)
        .applyQuaternion(core.quaternion).add(core.position)
      const wrist = hand.position
      wrist.set(s * (0.35 + 0.31 * air), y + 0.115 + (double ? 0.26 : 0.155) * air + 0.16 * sink,
        0.17 - 0.38 * air + 0.23 * sink - 0.13 * s * backStep)
      if (hold > 0) {
        const turn = smoothstep(u, 0.19, 0.42)
        target.set(ball.x + s * (0.035 + 0.074 * tuck) - s * 0.06 * releaseBlend,
          ball.y + 0.161 - 0.291 * turn + 0.15 * tuck,
          ball.z - 0.081 + 0.056 * turn)
        target.y = lerp(target.y, y + (reach ? 1.107 : 0.979), releaseBlend)
        target.z += (floater ? 0.028 : 0.105) * releaseBlend
        wrist.lerp(target, hold)
      }
      const flip = smoothstep(u, 0.13, 0.43)
      hand.rotation.set(-0.55 - hold * (0.73 + flip * (floater ? 1.4 : 0.72) - 0.93 * releaseBlend),
        s * hold * (reverse ? 0.98 : 0.36), s * (0.17 - hold * flip * 0.54))
      hinge.set(s * (0.71 - 0.36 * send), -0.8, -0.56 + 0.82 * send)
      arm(part, 0.25 + 0.48 * tuck + 0.31 * releaseBlend * hold)
    }
  }

  // 篮筐相对持球人始终在局部 +Z。起跳随球移动，抓框时腕部锁在篮圈，
  // 此后身体荡回、屈膝卸力。封盖成立则从断球帧收臂落地，不播放挂框和庆祝。
  function slam(p: CourtPlayer, ball: Ball, blocked: boolean) {
    const t = ball.age, side = p.hand
    const power = ball.finish === 'power'
    const distance = Math.hypot(HOOP.x - p.x, HOOP.z - p.z)
    if (blocked && blockedAt < 0) blockedAt = Math.min(t, 0.37)
    const ascent = blocked ? Math.min(t, blockedAt + 0.045) : t
    const dip = smoothstep(t, 0, 0.09)
    const rise = 1 - (1 - THREE.MathUtils.clamp((ascent - 0.09) / 0.365, 0, 1)) ** 2.25
    const reach = finishReach(power ? 'power' : 'tomahawk', ascent)
    const contact = smoothstep(ascent, 0.452, 0.536)
    const hang = smoothstep(ascent, 0.46, 0.68)
    const release = blocked ? blockedAt : power ? 0.78 : 0.69
    const landing = blocked ? 0.74 : release + 0.335
    const letGo = smoothstep(t, release, release + 0.21)
    const drop = THREE.MathUtils.clamp((t - release - 0.04) / (landing - release - 0.04), 0, 1) ** 2
    const sink = smoothstep(t, landing - 0.018, landing + 0.068) * (1 - smoothstep(t, landing + 0.068, landing + 0.225))
    const air = rise * (1 - drop)
    const swing = Math.sin(Math.PI * smoothstep(t, 0.49, 0.99))
    const retreat = 1 - smoothstep(t, release, blocked ? 0.96 : 1.64)
    const stride = Math.sin(Math.PI * 2 * smoothstep(t, landing, landing + 0.52))
    const salute = blocked ? 0 : smoothstep(t, 1.21, 1.41) * (1 - smoothstep(t, 1.59, 1.86))
    const punch = smoothstep(t, 1.38, 1.51)
    const shrug = rise * (1 - hang) * (1 - letGo)
    const y = lerp(0.847 - 0.154 * dip + 1.286 * rise - 0.378 * hang, 0.847, drop) - 0.188 * sink
    mesh.position.z = finishTravel(power ? 'power' : 'tomahawk', distance) * reach * retreat
    const windup = power ? 0 : Math.sin(Math.PI * reach) * (1 - letGo)
    const lean = side * (0.08 * dip * (1 - rise) - 0.092 * reach * (1 - hang))
    core.position.set(lean, y, -0.052 + 0.114 * swing)
    core.rotation.set(0.14 + 0.26 * dip * (1 - rise) * (1 - drop) - 0.123 * air + 0.32 * sink - 0.21 * salute,
      side * (0.27 * air * (1 - hang) + 1.05 * salute + 0.49 * windup - (power ? 0 : 0.34 * swing)),
      side * (0.13 * air - 0.16 * salute + 0.21 * windup))
    head.position.set(0, 0.757, 0.025).applyQuaternion(core.quaternion).add(core.position)
    head.rotation.set(-0.15 - 0.22 * air + 0.34 * sink, side * 1.26 * salute, 0.04 * side * air)

    // 抬膝与后摆腿错开，挂框时脚随惯性前摆，落地后迈步收势。
    const dx = ball.x - p.x, dz = ball.z - p.z
    const sin = Math.sin(p.dir), cos = Math.cos(p.dir)
    const ballX = dx * cos - dz * sin
    const ballZ = dx * sin + dz * cos - mesh.position.z
    for (const part of sides) {
      const { s, thigh, calf, foot, upper, hand } = part
      const strong = s === side
      const tuck = air * (1 - hang)
      const backStep = Math.max(0, s * side * stride)
      thigh.position.set(0.1 * s + lean, y, core.position.z)
      foot.position.set(s * (0.18 + 0.12 * sink + 0.065 * salute),
        0.102 + Math.max(0, y - 0.847) + tuck * (strong ? 0.32 : 0.235) + swing * 0.21 + backStep * 0.132,
        s * (0.14 * dip * (1 - rise) - 0.074 + 0.22 * stride) + tuck * (strong ? power ? 0.22 : 0.37 : -0.44) + swing * 0.378)
      foot.rotation.set(tuck * (strong ? 0.18 : 1.08) - 0.35 * swing + 0.44 * backStep, s * 0.152, 0)
      hinge.set(s * 0.32, 0, 1)
      chain(thigh, calf, foot, 0.404, 0.403)

      const raise = strong || power ? shrug : 0
      upper.position.set(0.223 * s * core.scale.x, 0.487 + 0.049 * raise, 0.061 * raise)
        .applyQuaternion(core.quaternion).add(core.position)
      const wrist = hand.position
      wrist.set(s * (0.38 + 0.11 * air + 0.21 * windup), y + 0.165 + 0.17 * air + 0.21 * sink + 0.28 * windup, 0.19 - 0.42 * air + 0.18 * sink)
      // 双臂重扣与单臂劈扣共用篮圈上的握点，抬球、压腕、屈指三个关节分开驱动。
      const carry = strong ? 1 : power ? smoothstep(ascent, 0.20, 0.395) : 0
      const grip = carry * (1 - letGo)
      if (grip > 0) {
        target.set(ballX + s * 0.108, ball.y + 0.157 - 0.205 * rise, ballZ - 0.157)
        if (blocked) {
          target.set(s * 0.32, y + 0.85, 0.37)
        } else {
          target.x = lerp(target.x, s * 0.155, contact)
          target.y = lerp(target.y, HOOP.y + 0.036, contact)
          target.z = lerp(target.z, distance - mesh.position.z - 0.343, contact)
        }
        wrist.lerp(target, grip)
      }
      if (salute > 0) {
        if (strong) target.set(s * (0.133 + punch * 0.28), 0.403 - 0.245 * punch, 0.237)
        else target.set(s * 0.41, 0.252, -0.168)
        wrist.lerp(target.applyQuaternion(core.quaternion).add(core.position), salute)
      }
      hand.rotation.set(-0.65 - grip * (0.74 + 1.04 * rise - 0.77 * contact) - 1.49 * salute, 0, s * 0.18)
      hinge.set(s * 0.95, -0.43, -0.73 + 1.05 * grip * rise)
      arm(part, 1.49 * contact * grip + 2.42 * salute)
    }
  }

  let speed = 0, gather = 0, phase = 0, dribble = 0
  let lastDrive = 1
  let number = ''
  const pickup = new THREE.Vector3()
  function animate(time: number, dt: number, pose: AthletePose) {
    const { moving, charging, offense, flight, block = 0, strafe = 0, forward = 1, pose: p } = pose
    if (number !== ROSTER[p.style].number) {
      number = ROSTER[p.style].number
      printNumber(mesh.material.map!, kit, number)
    }
    core.scale.x = p.style === 'power' ? 1.14 : p.style === 'guard' ? 1.06 : 1
    if (!pose.blocked) blockedAt = -1
    if (offense && pose.ball?.finish) {
      speed = gather = dribble = 0
      lastDrive = 1
      if (pose.ball.dunk) slam(p, pose.ball, pose.blocked)
      else layup(p, pose.ball.finish, pose.ball.age, pose.blocked)
      return
    }
    mesh.position.z = 0
    // 换手时用同一份动作进度驱动球、髋部和双脚。前半程压低试探，拍地后另一只手接球。
    const driving = offense && p.dashLeft > 0 && !pose.ball
    const t = driving ? 1 - p.dashLeft / moveDuration(p.move) : 1
    if (t < lastDrive - 0.2) pickup.copy(ballAnchor)
    lastDrive = t
    const cut = driving ? smoothstep(t, 0, 0.24) * (1 - smoothstep(t, 0.69, 1)) : 0
    const cross = p.move === 'cross' ? cut : 0
    const split = p.move === 'between' ? cut : 0
    const wrap = p.move === 'behind' ? cut : 0
    const switchAt = p.move === 'dash' ? 1 : smoothstep(t, 0.14, 0.78)
    const carrySide = p.hand * (2 * switchAt - 1)
    const sway = cut * carrySide
    const elapsed = offense && flight !== null ? flight : 10
    // 球先过髋，再从投篮侧送到额前。离手后屈腕，辅助手先放下。
    const sniper = p.style === 'sniper'
    const shot = jumpShots[p.style]
    const release = 1 - smoothstep(elapsed, shot.hold, shot.hold + 0.32)
    const fade = p.jumper === 'fade'
    const pullup = p.jumper === 'pullup'
    const duration = shot.duration + (fade ? 0.063 : 0)
    const jump = Math.min(1, elapsed / duration)
    const launch = 4 * jump * (1 - jump)
    const lift = block * 0.59 + launch * (shot.height + (fade ? 0.059 : pullup ? 0.034 : 0))
    const follow = smoothstep(elapsed, 0, sniper ? 0.085 : 0.13)
    const land = smoothstep(jump, 0.91, 1) * (1 - smoothstep(elapsed, duration + 0.04, duration + 0.245))
    const drift = fade ? -0.375 : pullup ? 0.205 : shot.drift
    const recover = smoothstep(elapsed, duration + 0.04, duration + 0.46)
    const resetStep = Math.sin(recover * 2 * Math.PI) * Math.abs(drift)
    mesh.position.z = drift * smoothstep(jump, 0, 0.96) * (1 - recover)
    const contest = smoothstep(block, 0, 0.29)
    gather = charging ? Math.min(1, gather + dt / (sniper ? 0.49 : 0.53)) : 0
    const set = Math.max(smoothstep(gather, 0, 1), release)
    const load = Math.sin(Math.PI * gather)
    speed = lerp(speed, moving && !charging && lift < 0.01 ? 1 : 0, 1 - Math.exp(-15 * dt))
    phase += dt * (driving ? 16 : offense ? 10 : 12)
    // 抛物线顶点与手掌相接。收球时冻结相位，防止两手上举期间球继续往下落。
    if (driving) dribble = 0
    else if (!charging && flight === null) dribble = (dribble + dt * (1.76 + 0.63 * speed)) % 1
    const dribbleHeight = 1 - (2 * Math.min(dribble, 1 - dribble)) ** 2
    const step = speed * Math.sin(phase)
    const breathe = 0.009 * Math.sin(time * 3)
    const stance = offense ? (p.style === 'handle' ? 0.814 : 0.847) : (p.style === 'guard' ? 0.73 : 0.774)
    const y = lerp(stance, 0.905, Math.min(1, 5 * lift)) + lift + breathe - 0.035 * Math.abs(step)
      - (pullup ? 0.169 : 0.117) * load - 0.109 * land - cut * 0.083 - split * 0.087 - cross * 0.043
    core.position.set(step * 0.021 + 0.091 * sway, y, -0.052 + lift * 0.12 - 0.085 * wrap)
    core.rotation.set((0.14 + speed * 0.12) * (1 - set) - block * 0.07 + 0.14 * cut
      + 0.16 * load + (drift * 0.54 - 0.11) * launch + 0.235 * land,
      0.12 * step - (offense ? p.hand * 0.105 : 0) * (1 - set) + 0.68 * carrySide * wrap - 0.32 * p.hand * split
      + shot.roll * set * (1 + launch), -strafe * speed * 0.13 - 0.26 * sway - 0.083 * launch)
    head.position.set(0, 0.757, 0.025).applyQuaternion(core.quaternion).add(core.position)
    head.rotation.set(-0.093 - set * 0.11, core.rotation.y * 0.25, core.rotation.z * 0.5)

    const bounce = lerp(BALL_RADIUS, DRIBBLE_BALL.y, dribbleHeight)
    ballAnchor.set(
      lerp(Math.abs(DRIBBLE_BALL.x) * p.hand, READY_BALL.x, set) - 0.123 * load,
      lerp(bounce, READY_BALL.y, set) - 0.12 * load,
      lerp(DRIBBLE_BALL.z, READY_BALL.z, set) + 0.19 * Math.sin(set * Math.PI),
    )
    if (driving) {
      const descent = t < 0.46 ? t / 0.46 : (1 - t) / 0.54
      const around = smoothstep(t, 0, 0.35) * (1 - smoothstep(t, 0.62, 1))
      ballAnchor.set(
        carrySide * (0.46 + 0.105 * cut + 0.14 * cross),
        lerp(0.9 - 0.16 * cut, BALL_RADIUS, descent ** 2),
        0.25 + 0.38 * cross + 0.4 * (cut - cross - split - wrap)
          - 0.91 * around * wrap - (0.28 + 0.44 * carrySide * p.hand) * split,
      ).lerp(pickup, 1 - smoothstep(t, 0, 0.22))
    }
    for (const part of sides) {
      const { s, thigh, calf, foot, upper, hand } = part
      const stride = s * step
      const stepLift = Math.max(0, -s * Math.cos(phase)) * speed * (1 - cut)
      thigh.position.set(s * 0.1 + core.position.x, y, core.position.z)
      foot.position.set(s * (offense ? 0.181 : 0.263) + stride * strafe * (offense ? 0.089 : 0.145) * (1 - cut)
        + s * (0.167 * cross + 0.145 * split + 0.059 * wrap),
        0.102 + lift + stepLift * 0.139 + launch * (s > 0 ? 0.093 : fade ? 0.225 : 0.056)
          + Math.max(0, s * resetStep) * 0.236,
        (stride * forward * 0.249 - (offense ? s * 0.074 : 0)) * (1 - cut)
          + s * p.hand * (0.341 * split + 0.16 * cut * (1 - split)) - 0.27 * lift
          - s * (shot.roll * 0.88 * launch + 0.043 * land + resetStep * 0.31)
          + (fade ? 0.236 * launch : pullup ? -s * 0.179 * load : 0))
      foot.rotation.set(0.51 * stepLift + 0.84 * lift, s * 0.152, 0)
      hinge.set(s * 0.28, 0, 1)
      chain(thigh, calf, foot, 0.404, 0.403)

      upper.position.set(0.223 * s * core.scale.x, 0.487, 0).applyQuaternion(core.quaternion).add(core.position)
      const wrist = hand.position
      if (offense) {
        if (flight !== null) wrist.set(0.335 * s, y + 0.052, 0.18 - 0.175 * stride)
        else {
          wrist.set(s * (0.413 + 0.107 * cut), y + 0.19 + 0.13 * stride + 0.097 * cut, 0.32 - 0.17 * stride)
          const guide = s === p.hand ? switchAt : 1 - switchAt
          target.set(ballAnchor.x, Math.max(y - 0.064, ballAnchor.y + 0.173), ballAnchor.z - 0.057 + 0.117 * wrap)
          wrist.lerp(target, guide)
        }
        target.set(s < 0 ? -0.101 : 0.15, Math.max(0.8, ballAnchor.y - (s < 0 ? 0.15 : 0.084)), ballAnchor.z - 0.081)
        if (flight !== null) {
          target.x = lerp(target.x, s < 0 ? -0.126 : 0.353, follow)
          target.y = lerp(target.y, y + (s < 0 ? p.style === 'guard' ? 1.11 : 1.012 : 0.768), follow)
          target.z = lerp(target.z, s < 0 ? p.style === 'guard' ? 0.19 : 0.33 : 0.352, follow)
        }
        const hold = s > 0 && flight !== null ? 1 - smoothstep(elapsed, 0.15, 0.43) : set
        wrist.lerp(target, hold)
        const flick = flight !== null ? follow * (s < 0 ? (sniper ? 2.16 : 1.87) : 0.49) : 0
        hand.rotation.set(lerp(flight !== null ? -0.34 : -1.23, -2.64 + flick, hold), 0, s * (0.09 - 0.28 * hold))
        hinge.set(s * (0.57 - hold * 0.26 + 0.6 * wrap), -0.55, -0.95 + 1.68 * hold)
      } else {
        wrist.set(s * (0.71 - 0.45 * contest), y + 0.439 + contest * 0.584, 0.296)
        hand.rotation.set(-0.82 - contest * 1.9, 0, s * 0.59 * (1 - contest))
        hinge.set(s * 0.72, -0.7, -0.46)
      }
      arm(part, 0.22)
    }
  }

  return {
    root, ballAnchor, offset: mesh.position, animate,
    dispose() {
      root.removeFromParent()
      mesh.geometry.dispose()
      mesh.skeleton.dispose()
      mesh.material.map?.dispose()
      mesh.material.dispose()
    },
  }
}
