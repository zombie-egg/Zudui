import * as THREE from 'three'

import type { PlayStyle } from '@/lib/basketball'
import { ROSTER } from './basketball-roster'
import { canvasTexture, shade } from './kit'

const white = '#fffdf7'
const ink = '#131624'

// 按照片区分轮廓和配色。高度单独作用在骨架上，比赛用球的半径和离手点保持统一。
const profiles = {
  handle: { label: 'IRVING', skin: '#975935', height: 0.95, torso: 0.98, arms: 0.96,
    base: '#141923', print: white, piping: '#9aa9b7', sleeve: 1 },
  sniper: { label: 'CURRY', skin: '#d89263', height: 1, torso: 1, arms: 1,
    base: '#123b87', print: '#ffcd40', piping: '#ffb91e', sleeve: 0 },
  power: { label: 'JAMES', skin: '#935230', height: 1.035, torso: 1.15, arms: 1.19,
    base: '#211c23', print: '#ffcd73', piping: '#a7223f', sleeve: -1 },
  guard: { label: 'YAO', skin: '#efad82', height: 1.125, torso: 1.075, arms: 1.055,
    base: '#f8f6ee', print: '#bd1530', piping: '#e52833', sleeve: 0 },
  kobe: { label: 'BRYANT', skin: '#91502b', height: 1.01, torso: 1.045, arms: 1.07,
    base: '#44207b', print: white, piping: '#ffb72a', sleeve: -1 },
  young: { label: 'YOUNG', skin: '#b9754f', height: 1, torso: 0.965, arms: 0.935,
    base: '#ffbd16', print: white, piping: '#51248c', sleeve: 0 },
} satisfies Record<PlayStyle, object>

type Kit = typeof profiles[PlayStyle]

// 一套正背环绕图集。下面预留一行白色供球衣以外的蒙皮顶点采样。
function jersey(kit: Kit, number: string) {
  const { base, piping, print } = kit
  return canvasTexture(512, 256, c => {
    c.fillStyle = 'white'
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = base
    c.fillRect(0, 0, 512, 224)
    // 把腰部褶皱、侧缝和肩部小标记烘进同一张贴图，保持每人一次绘制。
    const fold = c.createLinearGradient(0, 130, 10, 215)
    fold.addColorStop(0, 'rgba(0,0,0,0)')
    fold.addColorStop(0.48, 'rgba(0,0,0,0.13)')
    fold.addColorStop(0.68, 'rgba(255,255,255,0.07)')
    fold.addColorStop(0.94, 'rgba(0,0,0,0.21)')
    c.fillStyle = fold
    c.fillRect(0, 130, 512, 74)
    // 两侧从腋下收向腰线，拼色嵌条和滚边分开。
    for (const x of [0, 256, 512]) {
      for (const [width, color] of [[42, print], [38, piping], [23, base]] as const) {
        c.fillStyle = color
        c.beginPath()
        c.moveTo(x - width, 0)
        c.lineTo(x + width, 0)
        c.lineTo(x + width * 0.39, 176)
        c.lineTo(x + width * 0.7, 221)
        c.lineTo(x - width * 0.7, 221)
        c.lineTo(x - width * 0.39, 176)
        c.fill()
      }
    }
    c.textAlign = 'center'
    c.lineJoin = 'round'
    for (const x of [128, 384]) {
      const front = x === 128
      c.beginPath()
      c.moveTo(x - 48, 0)
      if (front) c.quadraticCurveTo(x - 36, 25, x, 36)
      else c.quadraticCurveTo(x - 32, 17, x, 17)
      if (front) c.quadraticCurveTo(x + 36, 25, x + 48, 0)
      else c.quadraticCurveTo(x + 32, 17, x + 48, 0)
      c.fillStyle = kit.skin
      c.fill()
      c.strokeStyle = print
      c.lineWidth = 15
      c.stroke()
      c.strokeStyle = piping
      c.lineWidth = 9
      c.stroke()
      if (front) {
        c.fillStyle = print
        for (const offset of [0, 9]) {
          c.beginPath()
          c.moveTo(x - 65 + offset, 29)
          c.lineTo(x - 59 + offset, 29)
          c.lineTo(x - 65 + offset, 42)
          c.lineTo(x - 71 + offset, 42)
          c.fill()
        }
      }
      c.fillStyle = print
      c.font = 'bold 27px Arial, sans-serif'
      c.fillText(front ? "LI’AN" : kit.label, x, 74, 129)
      c.font = 'bold 119px Arial, sans-serif'
      c.strokeStyle = piping
      c.lineWidth = 7
      c.strokeText(number, x, 179, 118)
      c.fillText(number, x, 179, 118)
    }
    c.fillStyle = piping
    c.fillRect(0, 204, 512, 6)
    c.fillStyle = print
    c.fillRect(0, 214, 512, 5)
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

  build(kit: Kit, number: string) {
    const geometry = new THREE.BufferGeometry()
    geometry.setIndex(this.indices)
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2))
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.joints, 4))
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.weights, 4))
    geometry.computeVertexNormals()
    const map = jersey(kit, number)
    const material = new THREE.MeshLambertMaterial({ map, vertexColors: true })
    const mesh = new THREE.SkinnedMesh(geometry, material)
    mesh.add(...this.bones)
    mesh.bind(new THREE.Skeleton(this.bones))
    // 包住扣篮和封盖的最高点，避免首次渲染遍历所有蒙皮顶点。
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 1.83)
    return mesh
  }
}

function face(g: AthleteGeometry, style: PlayStyle, { skin }: Kit) {
  const head = g.bone()
  const yao = style === 'guard', young = style === 'young'
  const james = style === 'power', kobe = style === 'kobe'
  const curry = style === 'sniper', irving = style === 'handle'
  const hair = curry ? '#38251d' : '#20191b'
  const dark = shade(hair, 0.54)
  const jaw = yao ? 0.109 : james ? 0.096 : young ? 0.061 : 0.077
  const brow = yao ? 0.151 : young ? 0.137 : 0.145
  g.shape(head, skin, [
    [-0.175, 0, 0, 0.052], [-0.16, jaw * 0.75, 0.079, 0.062], [-0.134, jaw, 0.101, 0.043],
    [-0.096, jaw + 0.032, 0.128, 0.022], [-0.047, brow - 0.004, 0.154, 0.004],
    [0.014, brow, 0.16], [0.064, brow, 0.155], [0.121, brow * 0.85, 0.134],
    [0.16, 0.079, 0.085], [0.178, 0],
  ], 20)
  for (const s of [-1, 1]) {
    g.oval(head, skin, s * brow, -0.037, -0.004, 0.025, 0.042, 0.028, 0.006 * s)
    g.oval(head, shade(skin, 0.68), s * (brow + 0.01), -0.035, 0.013, 0.012, 0.024, 0.01)
    const eye = yao ? 0.011 : kobe || james ? 0.013 : 0.015
    g.oval(head, '#eee1d4', s * 0.056, -0.024, 0.146, 0.024, eye, 0.012, 0.004 * s)
    g.oval(head, dark, s * 0.055, -0.023, 0.155, 0.013, eye, 0.009)
    g.oval(head, white, s * 0.055 - 0.004, -0.018, 0.163, 0.0035, 0.0035, 0.003)
    g.oval(head, hair, s * 0.057, 0.009, 0.151, 0.032, james ? 0.012 : 0.009, 0.007,
      s * (kobe || james ? 0.021 : 0.009))
  }
  g.shape(head, shade(skin, 0.96), [
    [-0.083, 0, 0, 0.142], [-0.073, yao ? 0.019 : 0.026, 0.019, 0.155],
    [-0.063, 0.019, 0.023, 0.157], [-0.034, 0.012, 0.011, 0.155], [0.007, 0.012, 0.005, 0.154],
  ])
  g.oval(head, shade(skin, 0.31), 0, -0.111, 0.146, 0.035, 0.005, 0.005)
  g.oval(head, shade(skin, 1.12), 0, -0.119, 0.144, 0.026, 0.004, 0.004)
  if (!yao) {
    const beard = kobe ? shade(skin, 0.47) : hair
    g.oval(head, beard, 0, -0.093, 0.148, 0.048, kobe ? 0.005 : 0.009, 0.005)
    if (young || kobe) {
      g.oval(head, beard, 0, -0.153, 0.121, young ? 0.047 : 0.032, young ? 0.029 : 0.018, 0.023)
    } else {
      const length = james ? 0.216 : irving ? 0.197 : 0.18
      g.shape(head, hair, [
        [-length, 0, 0, 0.077], [-length + 0.014, jaw, 0.074, 0.069],
        [-0.151, jaw + 0.017, 0.103, 0.049], [-0.122, jaw + 0.034, 0.121, 0.025],
        [-0.096, jaw + 0.036, 0.117, 0.009],
      ], 14)
      for (const s of [-1, 1]) {
        g.oval(head, hair, s * 0.119, -0.076, 0.048, james ? 0.031 : 0.023, 0.082, 0.053, s * 0.028)
        g.oval(head, hair, s * 0.083, -0.115, 0.096, james ? 0.034 : 0.029, 0.033, 0.028, s * 0.041)
      }
    }
  }
  if (kobe) return head
  if (yao) {
    g.shape(head, hair, [
      [0.055, 0.156, 0.163], [0.137, 0.151, 0.162, -0.007], [0.184, 0.136, 0.142],
      [0.197, 0.089, 0.092], [0.201, 0],
    ], 16)
  } else if (james) {
    g.shape(head, dark, [
      [0.086, 0.146, 0.157], [0.126, 0.134, 0.139, -0.005],
      [0.164, 0.091, 0.093], [0.185, 0],
    ], 18)
  } else {
    const h = young ? 0.171 : irving ? 0.127 : 0.139
    g.shape(head, hair, [[young ? 0.064 : 0.057, brow + 0.005, 0.163],
      [0.126, 0.138, 0.15], [0.176, 0.084, 0.088]], 20)
    g.oval(head, hair, 0, h, -0.016, 0.151, young ? 0.113 : 0.096, 0.159, 0, 16)
    // 用两圈大小错落的发束围出高顶、短卷发和低渐层的不同发际线。
    for (let j = 0; j < 28; j++) {
      const a = j * Math.PI / 7 + (j >= 14 ? 0.21 : 0)
      const r = (j >= 14 ? 0.09 : 0.133) * (young ? 1.09 : 1)
      const size = (0.93 + 0.15 * Math.sin(j * 9)) * (young ? 0.064 : irving ? 0.049 : 0.036)
      const y = h + (j >= 14 ? 0.056 : -0.019) + size * Math.sin(j * 15) / 4
      g.oval(head, j % 3 ? hair : dark, r * Math.sin(a), y,
        r * Math.cos(a) - 0.017, size, size * 1.11, size, 0, 6)
    }
  }
  g.oval(head, dark, 0, james || young ? 0.045 : 0.028, -0.077, brow, 0.128, 0.098, 0, 14)
  for (const s of [-1, 1]) {
    g.oval(head, young ? shade(skin, 0.36) : hair, (brow - 0.009) * s, 0.04, 0.005,
      0.019, 0.064, 0.058, 0.005 * s)
  }
  return head
}

function limbs(g: AthleteGeometry, s: number, style: PlayStyle, kit: Kit) {
  const thigh = g.bone(), calf = g.bone(), foot = g.bone()
  const upper = g.bone(), lower = g.bone(), hand = g.bone()
  const { skin, piping: trim } = kit
  const knee = style === 'young' ? ink : style === 'sniper' && s > 0 ? white : skin
  g.oval(thigh, knee, 0, -0.328, 0, 0.081, 0.143, 0.087, 0, 12)
  g.shape(thigh, kit.base, [
    [-0.293, 0.101, 0.119], [-0.23, 0.107, 0.125], [-0.081, 0.113, 0.138], [0.021, 0.088, 0.108], [0.049, 0],
  ], 12)
  g.shape(thigh, trim, [[-0.314, 0.104, 0.12], [-0.292, 0.102, 0.119]], 12)
  g.shape(thigh, ink, [[-0.333, 0.045], [-0.319, 0.104, 0.121], [-0.314, 0.104, 0.12]], 12)
  g.oval(thigh, trim, 0.103 * s, -0.142, 0, 0.012, 0.155, 0.026)
  g.shape(calf, knee, [
    [-0.385, 0.047], [-0.243, 0.063, 0.063, -0.012], [-0.132, 0.074, 0.079, -0.012],
    [-0.053, 0.067, 0.073], [0, 0.067, 0.078], [0.052, 0.056], [0.074, 0],
  ])
  g.shape(calf, white, [[-0.413, 0.05], [-0.283, 0.065, 0.067, -0.009], [-0.23, 0.07, 0.07, -0.012]])
  g.shape(calf, kit.base, [[-0.267, 0.069, 0.069, -0.01], [-0.25, 0.07, 0.07, -0.011]])
  // 鞋底、鞋面、侧面支撑、脚后跟和鞋带分别适应不同朝向。
  g.shape(foot, ink, [[-0.102, 0, 0, 0.052], [-0.101, 0.079, 0.148, 0.052], [-0.09, 0.083, 0.153, 0.052]], 14)
  g.shape(foot, white, [[-0.09, 0.083, 0.153, 0.052], [-0.065, 0.083, 0.155, 0.054], [-0.051, 0.072, 0.14, 0.054]], 14)
  g.shape(foot, kit.base, [
    [-0.064, 0.081, 0.152, 0.053], [-0.031, 0.077, 0.141, 0.048],
    [-0.009, 0.074, 0.097, 0.013], [0.039, 0.069, 0.078], [0.046, 0.037],
  ], 14)
  g.oval(foot, kit.piping, s * 0.072, -0.04, 0.036, 0.011, 0.019, 0.073)
  g.oval(foot, trim, 0, -0.011, -0.084, 0.04, 0.051, 0.013)
  for (let j = 0; j < 3; j++) g.oval(foot, white, 0, 0.018 - 0.018 * j, 0.093 + j * 0.023, 0.041, 0.007, 0.011)

  g.shape(upper, skin, [
    [-0.33, 0.035], [-0.303, 0.056], [-0.245, 0.058], [-0.166, 0.073, 0.078, 0.006],
    [-0.106, 0.07, 0.072], [-0.043, 0.086], [0.02, 0.081], [0.066, 0.052], [0.084, 0],
  ], 12)
  upper.scale.x = upper.scale.z = lower.scale.x = lower.scale.z = kit.arms
  if (kit.sleeve === s) {
    g.shape(upper, ink, [[-0.348, 0.033], [-0.303, 0.058], [-0.21, 0.072, 0.079]], 12)
    g.shape(upper, '#363744', [[-0.225, 0.071, 0.076], [-0.21, 0.074, 0.081]], 12)
  }
  if (style === 'handle' || style === 'young' || style === 'power' || style === 'kobe' && s < 0) {
    const tattoo = shade(skin, 0.41)
    for (let j = 0; j < 3; ++j) {
      g.oval(upper, tattoo, s * (0.081 - 0.005 * j), -0.081 - j * 0.037, 0,
        0.005, 0.034, 0.034 - j * 0.007, 0.003 * s)
    }
  }
  g.shape(lower, kit.sleeve === s ? ink : skin, [
    [-0.29, 0.032], [-0.224, 0.042], [-0.096, 0.063], [-0.038, 0.066], [0.023, 0.056], [0.055, 0],
  ])
  if (s === kit.sleeve || style === 'sniper' && s > 0) {
    g.shape(lower, kit.sleeve ? ink : white, [[-0.263, 0.044], [-0.209, 0.047]])
    g.shape(lower, trim, [[-0.224, 0.048], [-0.212, 0.048]])
  }
  g.oval(hand, skin, 0, -0.028, 0, 0.047, 0.079, 0.033)
  g.oval(hand, skin, s * -0.041, -0.037, 0.009, 0.015, 0.04, 0.016, s * 0.017)
  const fingers = g.bone()
  for (let j = 0; j < 4; j++) {
    g.oval(fingers, skin, 0.022 * (j - 1.5), -0.026, 0.006, 0.013, 0.048 - Math.abs(j - 1) * 0.006, 0.013, 0.006 * (1.5 - j))
  }
  return { s, thigh, calf, foot, upper, lower, hand, fingers }
}

export function buildModel(style: PlayStyle, alternate: boolean) {
  const profile = profiles[style]
  const kit = alternate ? { ...profile, base: profile.print, print: profile.base } : profile
  const { skin } = kit
  const g = new AthleteGeometry()
  const core = g.bone()
  const head = face(g, style, kit)
  const sides = [-1, 1].map(s => limbs(g, s, style, kit))
  g.shape(core, kit.base, [[-0.141, 0.08], [-0.081, 0.194, 0.137], [0.073, 0.18, 0.13]], 16)
  g.shape(core, '#ffffff', [
    [0.015, 0.196, 0.141], [0.081, 0.186, 0.139], [0.12, 0.193, 0.142], [0.21, 0.176, 0.132],
    [0.332, 0.205, 0.146], [0.429, 0.231, 0.155], [0.512, 0.22, 0.126], [0.55, 0.184, 0.111],
    [0.595, 0.089, 0.092],
  ], 24, true)
  g.shape(core, skin, [[0.554, 0.11], [0.597, 0.093], [0.631, 0.071], [0.712, 0.078]], 14)
  core.scale.x = kit.torso
  const mesh = g.build(kit, ROSTER[style].number)
  mesh.scale.y = kit.height
  return { mesh, core, head, sides, height: kit.height, accent: kit.piping }
}
