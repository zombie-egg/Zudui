import * as THREE from 'three'

import { BALL_RADIUS, DRIBBLE_BALL, READY_BALL } from '@/lib/basketball'
import { HAIR_COLORS, SKINS, colorOf, type Figure } from '@/lib/figure'
import { canvasTexture, shade } from './kit'

export type AthletePose = {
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
const { smoothstep, lerp } = THREE.MathUtils

function teamKit(home: boolean) {
  return home
    ? { base: white, shorts: '#103753', print: '#005369', piping: '#16cbba', number: '07' }
    : { base: '#f04b2e', shorts: '#d03324', print: white, piping: '#ffbd56', number: '23' }
}

type Kit = ReturnType<typeof teamKit>

// 正背面共用一张环绕球衣的图集。最下面一行留白，肤色、发型和鞋袜直接走顶点色。
function jersey({ base, print, piping, number }: Kit) {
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
      c.font = '900 128px Arial, sans-serif'
      c.strokeStyle = piping
      c.lineWidth = 8
      c.strokeText(number, x, 183, 124)
      c.strokeStyle = print
      c.lineWidth = 3
      c.strokeText(number, x, 183, 124)
      c.fillText(number, x, 183, 124)
    }
  })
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
    // 包住封盖的最高点，避免首次渲染遍历所有蒙皮顶点。
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.25, 0), 1.6)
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
  for (let j = 0; j < 4; j++) {
    g.oval(hand, skin, 0.022 * (j - 1.5), -0.1, 0.006, 0.013, 0.048 - Math.abs(j - 1) * 0.006, 0.013, 0.006 * (1.5 - j))
  }
  return { s, thigh, calf, foot, upper, lower, hand }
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
  const ballAnchor = new THREE.Vector3()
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

  let speed = 0, gather = 0, phase = 0, dribble = 0
  function animate(time: number, dt: number, pose: AthletePose) {
    const { moving, charging, offense, flight, block = 0, strafe = 0, forward = 1 } = pose
    const elapsed = offense && flight !== null ? flight : 10
    const release = 1 - smoothstep(elapsed, 0.34, 0.64)
    const launch = Math.sin(Math.PI * Math.min(1, elapsed / 0.39))
    const lift = block * 0.59 + launch * 0.235
    const follow = smoothstep(elapsed, 0, 0.115)
    const contest = smoothstep(block, 0, 0.29)
    gather = charging ? Math.min(1, gather + dt / 0.33) : 0
    const set = Math.max(smoothstep(gather, 0, 1), release)
    speed = lerp(speed, moving && !charging && lift < 0.01 ? 1 : 0, 1 - Math.exp(-15 * dt))
    phase += dt * (offense ? 10 : 12)
    // 抛物线顶点与手掌相接。收球时冻结相位，防止两手上举期间球继续往下落。
    if (!charging && flight === null) dribble = (dribble + dt * (1.76 + 0.63 * speed)) % 1
    const dribbleHeight = 1 - (2 * Math.min(dribble, 1 - dribble)) ** 2
    const step = speed * Math.sin(phase)
    const breathe = 0.009 * Math.sin(time * 3)
    const stance = offense ? 0.847 : 0.774
    const y = lerp(stance, 0.905, Math.min(1, 5 * lift)) + lift + breathe - 0.035 * Math.abs(step)
      - (charging ? 0.068 * Math.sin(Math.PI * gather) : 0)
    core.position.set(step * 0.021, y, -0.052 + lift * 0.12)
    core.rotation.set((0.14 + speed * 0.12) * (1 - set) - block * 0.07,
      0.12 * step + (offense ? 0.105 : 0) * (1 - set), -strafe * speed * 0.13)
    head.position.set(0, 0.757, 0.025).applyQuaternion(core.quaternion).add(core.position)
    head.rotation.set(-0.093 - set * 0.11, core.rotation.y * 0.25, core.rotation.z * 0.5)

    const bounce = lerp(BALL_RADIUS, DRIBBLE_BALL.y, dribbleHeight)
    ballAnchor.set(
      lerp(DRIBBLE_BALL.x, READY_BALL.x, set),
      lerp(bounce, READY_BALL.y, set),
      lerp(DRIBBLE_BALL.z, READY_BALL.z, set) + 0.14 * Math.sin(set * Math.PI),
    )
    for (const { s, thigh, calf, foot, upper, lower, hand } of sides) {
      const stride = s * step
      const stepLift = Math.max(0, -s * Math.cos(phase)) * speed
      thigh.position.set(s * 0.1 + core.position.x, y, core.position.z)
      foot.position.set(s * (offense ? 0.181 : 0.263) + stride * strafe * (offense ? 0.089 : 0.145),
        0.102 + lift + stepLift * 0.139, stride * forward * 0.249 - (offense ? s * 0.074 : 0) - 0.27 * lift)
      foot.rotation.set(0.51 * stepLift + 0.84 * lift, s * 0.152, 0)
      hinge.set(s * 0.28, 0, 1)
      chain(thigh, calf, foot, 0.404, 0.403)

      upper.position.set(0.223 * s, 0.487, 0).applyQuaternion(core.quaternion).add(core.position)
      const wrist = hand.position
      if (offense) {
        if (flight !== null) wrist.set(0.335 * s, y + 0.052, 0.18 - 0.175 * stride)
        else if (s < 0) wrist.set(-0.454, 0.815 + 0.258 * dribbleHeight, 0.193)
        else wrist.set(0.413, 1.037 + 0.13 * stride, 0.32 - 0.225 * stride)
        target.set(s < 0 ? -0.101 : 0.15, Math.max(0.8, ballAnchor.y - (s < 0 ? 0.15 : 0.084)), ballAnchor.z - 0.081)
        if (flight !== null) {
          target.x = lerp(target.x, s < 0 ? -0.126 : 0.353, follow)
          target.y = lerp(target.y, y + (s < 0 ? 1.002 : 0.768), follow)
          target.z = lerp(target.z, 0.352, follow)
        }
        wrist.lerp(target, set)
        const flick = flight !== null ? follow * (s < 0 ? 1.87 : 0.49) : 0
        hand.rotation.set(lerp(flight !== null ? -0.34 : -1.23, -2.64 + flick, set), 0, s * (0.09 - 0.28 * set))
        hinge.set(s * (0.57 - set * 0.26), -0.55, -0.95 + 1.68 * set)
      } else {
        wrist.set(s * (0.71 - 0.45 * contest), y + 0.439 + contest * 0.584, 0.296)
        hand.rotation.set(-0.82 - contest * 1.9, 0, s * 0.59 * (1 - contest))
        hinge.set(s * 0.72, -0.7, -0.46)
      }
      chain(upper, lower, hand, 0.309, 0.28)
    }
  }

  return {
    root, ballAnchor, animate,
    dispose() {
      root.removeFromParent()
      mesh.geometry.dispose()
      mesh.skeleton.dispose()
      mesh.material.map?.dispose()
      mesh.material.dispose()
    },
  }
}
