import * as THREE from 'three'

import { CLOTH_COLORS, HAIR_COLORS, SKINS, colorOf, isSkirt, type Figure } from '@/lib/figure'
import { mergeMeshes, shade, toon } from './kit'

export { toon, toonGradient } from './kit'

export type Character = {
  root: THREE.Group
  /** t 为秒，speed 为 0–1 的移动强度 */
  animate: (t: number, speed: number) => void
  holdBall: (amount: number) => void
  dispose: () => void
}

const GRAY = { skin: '#c3c7ce', cloth: '#a9aeb6', dark: '#8a8f98', hair: '#9499a2' }
// 像素画面里轮廓由后期按深度描出，模型本身不再带描边壳
const OUTLINE = null

type G = <T extends THREE.BufferGeometry>(geo: T) => T

// 日系 Q 版小人：约 3 头身，总高约 1.7；figure 为 null 时生成统一的小灰人
export function buildCharacter(figure: Figure | null): Character {
  const root = new THREE.Group()
  const geos: THREE.BufferGeometry[] = []
  const g: G = (geo) => (geos.push(geo), geo)
  const at = (parent: THREE.Object3D, geo: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(g(geo), toon(color))
    m.position.set(x, y, z)
    m.castShadow = true
    parent.add(m)
    return m
  }

  const f = figure
  const skin = f ? colorOf(SKINS, f.skin) : GRAY.skin
  const topC = f ? colorOf(CLOTH_COLORS, f.topColor) : GRAY.cloth
  const botC = f ? colorOf(CLOTH_COLORS, f.bottomColor) : GRAY.dark
  const shoeC = f ? colorOf(CLOTH_COLORS, f.shoesColor) : GRAY.dark
  const hairC = f ? colorOf(HAIR_COLORS, f.hairColor) : GRAY.hair
  const accC = f ? colorOf(CLOTH_COLORS, f.accColor) : GRAY.dark
  const top = f?.top ?? 'tee'
  const bottom = f?.bottom ?? 'jeans'
  const skirt = f ? isSkirt(bottom) : false

  const body = new THREE.Group()
  root.add(body)

  // 腿：以髋部为轴心，方便走路时摆动
  const legs: THREE.Group[] = []
  for (const side of [-1, 1]) {
    const hip = new THREE.Group()
    hip.position.set(0.085 * side, 0.62, 0)
    const shorts = bottom === 'shorts'
    const bare = skirt || shorts
    const wide = bottom === 'cargo' ? 1.15 : 1
    const leg = at(hip, new THREE.CapsuleGeometry(0.068, 0.42, 4, 12), bare ? skin : botC, 0, -0.27, 0)
    leg.scale.set(wide, 1, wide)
    if (skirt && bottom !== 'long-skirt' && f?.shoes !== 'sandals') at(hip, new THREE.CylinderGeometry(0.072, 0.07, 0.2, 12), '#fbfaf6', 0, -0.42, 0) // 长筒袜
    if (shorts) at(hip, new THREE.CylinderGeometry(0.09, 0.085, 0.2, 12), botC, 0, -0.08, 0)
    if (bottom === 'jeans') at(hip, new THREE.CylinderGeometry(0.074, 0.074, 0.045, 12), shade(botC, 1.25), 0, -0.48, 0)
    if (bottom === 'joggers') at(hip, new THREE.CylinderGeometry(0.075, 0.075, 0.05, 12), shade(botC, 0.78), 0, -0.48, 0)
    if (bottom === 'cargo') at(hip, new THREE.BoxGeometry(0.05, 0.1, 0.09), shade(botC, 0.85), 0.075 * side, -0.27, 0)
    if (bottom === 'slacks') at(hip, new THREE.BoxGeometry(0.008, 0.38, 0.01), shade(botC, 0.75), 0, -0.27, 0.068).userData.noOutline = true
    addShoe(hip, f?.shoes ?? 'sneakers', shoeC, skin, at)
    body.add(hip)
    legs.push(hip)
  }

  // 下装
  if (skirt) {
    // 高腰裙：腰头盖住上衣下摆，看起来是上衣塞进裙子里，裙子才完整露出来
    const W = 0.77
    at(body, new THREE.CylinderGeometry(0.158, 0.162, 0.1, 18), botC, 0, W - 0.03, 0).scale.z = 0.85
    const long = bottom === 'long-skirt'
    const h = long ? 0.52 : 0.32
    const bot = long ? 0.3 : bottom === 'aline' ? 0.28 : 0.26
    const sk = at(body, new THREE.CylinderGeometry(0.158, bot, h, bottom === 'pleated' ? 14 : 22), botC, 0, W - h / 2, 0)
    sk.scale.z = 0.92
    if (bottom === 'pleated') {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2
        const p = at(body, new THREE.BoxGeometry(0.014, h * 0.8, 0.014), shade(botC, 0.78), Math.sin(a) * 0.215, W - h * 0.55, Math.cos(a) * 0.215 * 0.92)
        p.rotation.y = a
        p.userData.noOutline = true
      }
    }
    if (bottom === 'aline') at(body, new THREE.CylinderGeometry(bot + 0.006, bot + 0.006, 0.035, 22), shade(botC, 0.75), 0, W - h + 0.025, 0).scale.z = 0.92
  } else {
    at(body, new THREE.CylinderGeometry(0.155, 0.16, 0.14, 18), botC, 0, 0.66, 0).scale.z = 0.85
  }

  // 上身
  const torso = at(body, new THREE.CapsuleGeometry(0.15, 0.2, 4, 18), topC, 0, 0.87, 0)
  torso.scale.set(1, 1, 0.8)
  const front = 0.125 // 胸前表面的 z
  const inner = (color: string, w = 0.07) => at(body, new THREE.BoxGeometry(w, 0.3, 0.02), color, 0, 0.88, front)
  switch (top) {
    case 'hoodie': {
      at(body, new THREE.TorusGeometry(0.11, 0.05, 8, 18), shade(topC, 0.9), 0, 1.07, -0.05).rotation.x = Math.PI / 2.3
      at(body, new THREE.BoxGeometry(0.17, 0.07, 0.02), shade(topC, 0.86), 0, 0.78, front)
      for (const s of [-1, 1]) at(body, new THREE.CylinderGeometry(0.006, 0.006, 0.1), '#ffffff', 0.035 * s, 0.98, front + 0.01).userData.noOutline = true
      break
    }
    case 'shirt':
      for (const s of [-1, 1]) at(body, new THREE.BoxGeometry(0.09, 0.03, 0.06), '#ffffff', 0.05 * s, 1.07, 0.08).rotation.z = 0.5 * s
      for (let i = 0; i < 3; i++) at(body, new THREE.SphereGeometry(0.011, 6, 6), shade(topC, 0.6), 0, 0.99 - i * 0.08, front + 0.01).userData.noOutline = true
      break
    case 'sweater':
      at(body, new THREE.TorusGeometry(0.08, 0.022, 8, 16), shade(topC, 0.82), 0, 1.07, 0).rotateX(Math.PI / 2)
      at(body, new THREE.CylinderGeometry(0.157, 0.157, 0.04, 18), shade(topC, 0.82), 0, 0.74, 0).scale.z = 0.82
      break
    case 'cardigan':
      inner('#fbfaf6', 0.09)
      for (let i = 0; i < 3; i++) at(body, new THREE.SphereGeometry(0.012, 6, 6), shade(topC, 0.6), 0.055, 0.96 - i * 0.08, front + 0.012).userData.noOutline = true
      break
    case 'sailor': {
      // 水手领：后背方领 + 胸前 V 领与领巾
      const collar = topC === '#314370' || topC === '#2c2b31' ? '#fbfaf6' : '#314370'
      at(body, new THREE.BoxGeometry(0.26, 0.16, 0.02), collar, 0, 1.0, -0.125)
      for (const s of [-1, 1]) at(body, new THREE.BoxGeometry(0.05, 0.18, 0.02), collar, 0.06 * s, 0.99, 0.11).rotation.z = 0.45 * s
      at(body, new THREE.ConeGeometry(0.05, 0.12, 6), accC, 0, 0.9, front + 0.02).rotation.x = Math.PI
      for (const s of [-1, 1]) at(body, new THREE.SphereGeometry(0.035, 8, 8), accC, 0.035 * s, 0.96, front + 0.02).scale.set(1.2, 0.8, 0.6)
      break
    }
    case 'blazer':
      inner('#fbfaf6', 0.09)
      at(body, new THREE.BoxGeometry(0.035, 0.2, 0.015), accC, 0, 0.92, front + 0.012)
      for (const s of [-1, 1]) at(body, new THREE.BoxGeometry(0.05, 0.14, 0.02), shade(topC, 0.82), 0.065 * s, 1.0, front + 0.008).rotation.z = -0.4 * s
      at(body, new THREE.BoxGeometry(0.05, 0.05, 0.01), '#f5d66c', 0.08, 0.92, front + 0.012).userData.noOutline = true
      break
    case 'jersey':
      at(body, new THREE.TorusGeometry(0.08, 0.02, 8, 16), '#fbfaf6', 0, 1.07, 0.01).rotateX(Math.PI / 2)
      at(body, new THREE.BoxGeometry(0.1, 0.12, 0.01), '#fbfaf6', 0, 0.9, front + 0.01).userData.noOutline = true
      at(body, new THREE.BoxGeometry(0.06, 0.08, 0.012), topC, 0, 0.9, front + 0.016).userData.noOutline = true
      break
    case 'jacket':
      inner('#fbfaf6')
      at(body, new THREE.BoxGeometry(0.01, 0.3, 0.025), shade(topC, 0.6), 0, 0.88, front + 0.012).userData.noOutline = true
      at(body, new THREE.TorusGeometry(0.09, 0.03, 8, 16), shade(topC, 0.85), 0, 1.07, 0).rotateX(Math.PI / 2)
      break
    case 'trench':
      at(body, new THREE.CylinderGeometry(0.17, 0.23, 0.36, 18), topC, 0, 0.56, 0).scale.z = 0.85
      at(body, new THREE.CylinderGeometry(0.158, 0.158, 0.04, 18), shade(topC, 0.72), 0, 0.74, 0).scale.z = 0.82
      for (const s of [-1, 1]) at(body, new THREE.BoxGeometry(0.06, 0.15, 0.02), shade(topC, 0.88), 0.06 * s, 1.0, front).rotation.z = -0.4 * s
      break
    default:
      at(body, new THREE.TorusGeometry(0.07, 0.016, 8, 16), shade(topC, 0.85), 0, 1.07, 0.01).rotateX(Math.PI / 2)
  }
  if (bottom === 'pinafore') {
    at(body, new THREE.BoxGeometry(0.17, 0.18, 0.02), botC, 0, 0.8, front + 0.01)
    for (const s of [-1, 1]) at(body, new THREE.BoxGeometry(0.03, 0.26, 0.24), botC, 0.07 * s, 0.93, 0).userData.noOutline = true
  }

  // 手臂：以肩部为轴心
  const arms: THREE.Group[] = []
  const shortSleeve = top === 'tee' || top === 'jersey'
  for (const side of [-1, 1]) {
    const sh = new THREE.Group()
    sh.position.set(0.19 * side, 1.03, 0)
    sh.rotation.z = 0.1 * side
    if (top === 'jersey') {
      at(sh, new THREE.SphereGeometry(0.06, 10, 10), topC, 0, -0.02, 0)
      at(sh, new THREE.CapsuleGeometry(0.046, 0.24, 4, 10), skin, 0, -0.18, 0)
    } else if (shortSleeve) {
      at(sh, new THREE.CapsuleGeometry(0.058, 0.08, 4, 10), topC, 0, -0.06, 0)
      at(sh, new THREE.CapsuleGeometry(0.046, 0.18, 4, 10), skin, 0, -0.22, 0)
    } else {
      at(sh, new THREE.CapsuleGeometry(0.056, 0.26, 4, 10), topC, 0, -0.17, 0)
      if (top === 'sweater' || top === 'cardigan' || top === 'hoodie') at(sh, new THREE.CylinderGeometry(0.058, 0.058, 0.04, 10), shade(topC, 0.82), 0, -0.31, 0)
    }
    at(sh, new THREE.SphereGeometry(0.052, 10, 10), skin, 0, -0.36, 0)
    body.add(sh)
    arms.push(sh)
  }

  // 头：大头、圆脸、大眼睛
  const head = new THREE.Group()
  head.position.y = 1.36
  body.add(head)
  at(head, new THREE.CylinderGeometry(0.05, 0.06, 0.12, 10), skin, 0, -0.24, 0)
  const face = at(head, new THREE.SphereGeometry(0.27, 32, 24), skin)
  face.scale.set(1, 0.95, 0.95)
  for (const s of [-1, 1]) at(head, new THREE.SphereGeometry(0.05, 10, 10), skin, 0.265 * s, -0.03, 0).scale.set(0.6, 1, 0.9)
  addFace(head, f, hairC, at)
  if (f && f.gender === '男' && f.beard !== 'none') addBeard(head, f.beard, hairC, skin, at)
  if (f) addHair(head, f, hairC, at)
  if (f) addAccessory(head, body, f, accC, at)

  // 合并：每个可动部件各自合并成几块网格
  for (const part of [body, ...legs, ...arms]) {
    const own = part.children.filter((c): c is THREE.Mesh => (c as THREE.Mesh).isMesh)
    geos.push(...mergeMeshes(part, own, OUTLINE))
  }
  const headMeshes: THREE.Mesh[] = []
  head.traverse((o) => { if ((o as THREE.Mesh).isMesh) headMeshes.push(o as THREE.Mesh) })
  geos.push(...mergeMeshes(head, headMeshes, OUTLINE))
  for (const c of [...head.children]) if (!(c as THREE.Mesh).isMesh) c.removeFromParent()
  // 小人只投影、不接收阴影：头发、帽子落在脸上的阴影在低分辨率像素阴影里会变成一片黑色噪点
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.receiveShadow = false
  })

  // 地面投影：柔和圆形阴影，不依赖阴影贴图也能看出站位
  const blob = new THREE.Mesh(g(new THREE.CircleGeometry(0.36, 24)), new THREE.MeshBasicMaterial({ color: '#4a3a2a', transparent: true, opacity: 0.2, depthWrite: false }))
  blob.rotation.x = -Math.PI / 2
  blob.position.y = 0.012
  root.add(blob)

  return {
    root,
    animate(t, speed) {
      const w = Math.sin(t * 10) * 0.65 * speed
      legs[0].rotation.x = w
      legs[1].rotation.x = -w
      arms[0].rotation.x = -w * 0.9
      arms[1].rotation.x = w * 0.9
      body.position.y = Math.abs(Math.sin(t * 10)) * 0.05 * speed + Math.sin(t * 2.2) * 0.008 * (1 - speed)
      head.rotation.z = Math.sin(t * 1.6) * 0.04 * (1 - speed)
      // 待机时偶尔眨眼：把头部整体微微点一下
      head.rotation.x = Math.sin(t * 0.9) * 0.03 * (1 - speed)
    },
    holdBall(amount) {
      arms[0].rotation.x = -2.35 * amount
      arms[1].rotation.x = -2.45 * amount
    },
    dispose() {
      for (const x of geos) x.dispose()
      ;(blob.material as THREE.Material).dispose()
    },
  }
}

type At = (parent: THREE.Object3D, geo: THREE.BufferGeometry, color: string, x?: number, y?: number, z?: number) => THREE.Mesh

// 鞋子：像素画面里脚只有几个像素，所以每种鞋都靠轮廓和大色块区分，而不是小细节
function addShoe(hip: THREE.Group, shoe: string, c: string, skin: string, at: At) {
  const y = -0.585
  const dark = shade(c, 0.6)
  const sole = (h: number, color: string, len = 0.27, w = 0.16, z = 0.04) => at(hip, new THREE.BoxGeometry(w, h, len), color, 0, y - 0.05 + h / 2, z)
  const toe = (color: string, sz = 0.9, sy = 1, r = 0.075) => {
    const m = at(hip, new THREE.CapsuleGeometry(r, 0.12, 4, 10), color, 0, y, 0.045)
    m.rotation.x = Math.PI / 2
    m.scale.set(1, 1, sz)
    m.scale.y = sy
    return m
  }
  switch (shoe) {
    case 'boots': {
      // 短靴：高到小腿、翻边浅色、粗跟
      at(hip, new THREE.CylinderGeometry(0.085, 0.085, 0.26, 12), c, 0, y + 0.1, 0)
      at(hip, new THREE.CylinderGeometry(0.095, 0.095, 0.05, 12), shade(c, 1.35), 0, y + 0.23, 0)
      toe(c, 0.95)
      sole(0.05, dark)
      at(hip, new THREE.BoxGeometry(0.15, 0.05, 0.08), dark, 0, y - 0.07, -0.06)
      break
    }
    case 'runners': {
      // 跑鞋：厚底、鞋身侧面一道亮色条、后跟撞色
      toe(c, 0.95)
      sole(0.055, '#fbfaf6')
      at(hip, new THREE.BoxGeometry(0.165, 0.035, 0.18), '#f4733f', 0, y + 0.005, 0.02)
      at(hip, new THREE.BoxGeometry(0.15, 0.07, 0.06), '#f5d66c', 0, y + 0.01, -0.07)
      break
    }
    case 'loafers': {
      // 乐福鞋：低矮扁平、薄深色底、脚背一道横带、露出白袜
      at(hip, new THREE.CylinderGeometry(0.072, 0.072, 0.05, 12), '#fbfaf6', 0, y + 0.06, 0)
      toe(c, 0.75, 0.75)
      sole(0.022, dark)
      at(hip, new THREE.BoxGeometry(0.155, 0.03, 0.04), dark, 0, y + 0.035, 0.09)
      at(hip, new THREE.BoxGeometry(0.04, 0.02, 0.045), '#f5d66c', 0, y + 0.05, 0.095)
      break
    }
    case 'maryjane': {
      // 玛丽珍：圆头、脚背一根细带加金扣、小方跟
      toe(c, 0.8, 0.8, 0.072)
      sole(0.022, dark)
      at(hip, new THREE.BoxGeometry(0.155, 0.022, 0.035), dark, 0, y + 0.06, 0.0)
      at(hip, new THREE.BoxGeometry(0.03, 0.03, 0.03), '#f5d66c', 0.075, y + 0.06, 0.0)
      at(hip, new THREE.BoxGeometry(0.1, 0.06, 0.06), dark, 0, y - 0.04, -0.06)
      break
    }
    case 'sandals': {
      // 凉鞋：露出脚趾和脚背，只有鞋底和两根带子
      toe(skin, 0.85, 0.7, 0.066)
      sole(0.035, c)
      for (const z of [0.07, -0.02]) at(hip, new THREE.BoxGeometry(0.16, 0.03, 0.035), dark, 0, y + 0.025, z)
      break
    }
    default: {
      // 帆布鞋：白色厚橡胶底、白色鞋头包边、脚背一排白鞋带
      toe(c, 0.95)
      sole(0.045, '#fbfaf6')
      at(hip, new THREE.SphereGeometry(0.07, 10, 8), '#fbfaf6', 0, y - 0.01, 0.14).scale.set(1.05, 0.7, 0.6)
      at(hip, new THREE.BoxGeometry(0.06, 0.02, 0.1), '#fbfaf6', 0, y + 0.065, 0.03)
    }
  }
}

const mix = (a: string, b: string, t: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()

// 像素画里整张脸只有二三十个像素：五官要大一号、对比更强，眉毛、鼻子、嘴才看得清
function addFace(head: THREE.Group, f: Figure | null, hairC: string, at: At) {
  const blushOn = !(f?.gender === '男' && f.beard === 'full')
  const style = f?.eyes ?? 'round'
  const dark = f ? '#2a1c1e' : '#6c7079'
  const skin = f ? colorOf(SKINS, f.skin) : GRAY.skin
  // 眉毛往深色拉一些，浅色头发（奶金、樱粉）的眉毛也不会糊进皮肤里
  const browC = mix(hairC, '#2a1c1e', 0.45)
  for (const s of [-1, 1]) {
    // 每只眼睛放在一个以头部中心为轴、朝外微转的小组里，元素按 z 贴在脸的表面上
    // 两眼中心约 ±0.095，眼间距约 1.3 个眼宽（Q 版脸的常见比例），眼睛略低于头部中线
    const eye = new THREE.Group()
    eye.position.set(0, -0.035, 0)
    eye.rotation.y = 0.38 * s
    head.add(eye)
    const z = 0.258
    const put = (geo: THREE.BufferGeometry, color: string, x: number, y: number, dz: number, sx: number, sy: number) => {
      const m = at(eye, geo, color, x, y, z + dz)
      m.scale.set(sx, sy, 0.3)
      m.userData.noOutline = true
      return m
    }
    if (!f) {
      put(new THREE.SphereGeometry(0.03, 10, 10), dark, 0, 0, 0, 1, 1.2)
    } else if (style === 'smile') {
      const arc = at(eye, new THREE.TorusGeometry(0.04, 0.014, 6, 14, Math.PI), dark, 0, -0.012, z + 0.004)
      arc.userData.noOutline = true
    } else {
      const big = (style === 'sparkle' ? 1.18 : 1) * 1.08
      const sy = style === 'sleepy' ? 0.6 : 1
      const oy = style === 'sleepy' ? -0.018 : 0
      put(new THREE.SphereGeometry(0.048, 14, 12), dark, 0, oy, 0, 0.85 * big, 1.25 * big * sy)
      put(new THREE.SphereGeometry(0.03, 12, 10), style === 'sparkle' ? '#9a62c8' : '#8a5a3e', 0, oy - 0.016 * big, 0.006, 0.85 * big, 0.9 * big * sy)
      put(new THREE.SphereGeometry(0.019, 8, 8), '#ffffff', 0.015 * s, oy + 0.022 * big * sy, 0.012, 1, 1)
      put(new THREE.SphereGeometry(0.009, 6, 6), '#ffffff', -0.014 * s, oy - 0.024 * big * sy, 0.012, 1, 1)
      if (style === 'sparkle') put(new THREE.SphereGeometry(0.007, 6, 6), '#ffffff', 0.02 * s, oy - 0.005, 0.012, 1, 1)
      // 上睫毛加粗；女生在外眼角多一笔上翘的睫毛
      const lash = put(new THREE.BoxGeometry(0.11 * big, 0.018, 0.02), dark, 0, oy + 0.058 * big * sy, 0.004, 1, 1)
      lash.rotation.z = (style === 'cool' ? -0.25 : 0.12) * s
      if (f.gender === '女') put(new THREE.BoxGeometry(0.034, 0.014, 0.02), dark, 0.055 * big * s, oy + 0.05 * big * sy, 0.004, 1, 1).rotation.z = 0.6 * s
      if (style === 'cool' || style === 'sleepy') put(new THREE.BoxGeometry(0.1, 0.03, 0.02), skin, 0, oy + 0.045, 0.014, 1, 1)
    }
    // 眉毛与腮红
    if (f) {
      const brow = at(eye, new THREE.CapsuleGeometry(0.011, 0.055, 2, 6), browC, 0, 0.098, z - 0.004)
      brow.rotation.z = Math.PI / 2 + (style === 'cool' ? -0.22 : 0.12) * s
      brow.userData.noOutline = true
      if (!blushOn) continue
      const blush = at(eye, new THREE.CircleGeometry(0.038, 16), '#f6a0a6', 0.035 * s, -0.075, z - 0.004)
      blush.scale.set(1.3, 0.75, 1)
      const m = blush.material as THREE.MeshToonMaterial
      m.transparent = true
      m.opacity = 0.7
      blush.userData.noOutline = true
    }
  }
  if (f) {
    // 小鼻头：比肤色深一档的一个点
    const nose = at(head, new THREE.SphereGeometry(0.014, 8, 6), shade(skin, 0.8), 0, -0.068, 0.247)
    nose.scale.set(1, 0.8, 0.6)
    nose.userData.noOutline = true
  }
  const smile = at(head, new THREE.TorusGeometry(f ? 0.026 : 0.022, f ? 0.01 : 0.008, 6, 12, Math.PI), f ? '#8c3a36' : '#71757c', 0, f ? -0.115 : -0.11, f ? 0.236 : 0.247)
  smile.rotation.z = Math.PI
  smile.rotation.x = -0.35
  smile.userData.noOutline = true
}

/** 下半张脸上的一块球面贴片（与脸一样压扁），做胡茬和络腮胡；yTop 为各方位的上沿高度 */
function jawGeo(r: number, thick: number, w: number, yTop: (phi: number) => number, yBot: number, cols = 40, rows = 10) {
  const pos: number[] = []
  const idx: number[] = []
  const th = (y: number) => Math.acos(Math.max(-1, Math.min(1, y / r)))
  for (const rr of [r, r - thick]) for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const phi = -w + (2 * w * j) / cols
    const a = th(yTop(phi))
    const t = a + (th(yBot) - a) * (i / rows)
    pos.push(Math.sin(phi) * Math.sin(t) * rr, Math.cos(t) * rr, Math.cos(phi) * Math.sin(t) * rr)
  }
  const n = (rows + 1) * (cols + 1)
  const o = (i: number, j: number) => i * (cols + 1) + j
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    idx.push(o(i, j), o(i + 1, j), o(i, j + 1), o(i, j + 1), o(i + 1, j), o(i + 1, j + 1))
    idx.push(n + o(i, j), n + o(i, j + 1), n + o(i + 1, j), n + o(i, j + 1), n + o(i + 1, j + 1), n + o(i + 1, j))
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// 胡子：颜色跟随发色；上唇的胡子在鼻子和嘴之间，络腮胡从鬓角一直包到下巴
function addBeard(head: THREE.Group, beard: Figure['beard'], c: string, skin: string, at: At) {
  // 上唇的胡子只有一两个像素高，比发色再深一档才看得出来
  const ink = mix(c, '#2a1c1e', 0.3)
  const jaw = (color: string, r: number, thick: number, w: number, top: (phi: number) => number) => {
    const m = at(head, jawGeo(r, thick, w, top, -r), color)
    m.scale.set(1, 0.95, 0.95)
    m.userData.noOutline = true
    return m
  }
  const tash = (len: number, r: number, x = 0, rz = 0, ry = 0) => {
    const m = at(head, new THREE.CapsuleGeometry(r, len, 3, 8), ink, x, -0.094, 0.243 - Math.abs(x) * 0.25)
    m.rotation.set(0, ry, Math.PI / 2 + rz)
    m.userData.noOutline = true
    return m
  }
  switch (beard) {
    case 'stubble':
      // 胡茬：一层偏发色的肤色，覆盖上唇、下巴和两腮
      jaw(mix(skin, c, 0.6), 0.273, 0.003, Math.PI * 0.46, (phi) => prof(phi, [[0, -0.08], [0.15, -0.08], [0.3, -0.02], [0.46, 0.02]]))
      break
    case 'small':
      tash(0.05, 0.02)
      break
    case 'line':
      tash(0.13, 0.017)
      break
    case 'eight':
      // 八字胡：左右两撇，外端往下垂
      for (const s of [-1, 1]) tash(0.07, 0.017, 0.045 * s, -0.5 * s, 0.3 * s)
      break
    case 'goatee': {
      tash(0.05, 0.016)
      at(head, new THREE.SphereGeometry(0.016, 8, 6), c, 0, -0.158, 0.205).scale.set(1.2, 1, 0.6)
      jaw(c, 0.284, 0.02, Math.PI * 0.12, () => -0.17)
      const tip = at(head, new THREE.ConeGeometry(0.045, 0.09, 8), c, 0, -0.26, 0.11)
      tip.rotation.x = Math.PI - 0.4
      break
    }
    case 'full': {
      // 络腮胡：鬓角接到两腮和下巴，嘴巴留在胡子上方
      jaw(c, 0.288, 0.03, Math.PI * 0.47, (phi) => prof(phi, [[0, -0.15], [0.1, -0.13], [0.2, -0.06], [0.32, 0.02], [0.42, 0.06]]))
      tash(0.11, 0.02)
      for (const s of [-1, 1]) at(head, new THREE.CapsuleGeometry(0.014, 0.05, 3, 8), c, 0.062 * s, -0.125, 0.222).rotation.y = 0.25 * s
      at(head, new THREE.SphereGeometry(0.08, 12, 8), c, 0, -0.2, 0.14).scale.set(1.3, 0.75, 0.7)
      break
    }
  }
}

// ——— 头发：参数化发壳 ———
// 一张贴着头皮的闭合发壳：从头顶沿球面往下，过了 tuck 之后自然下垂（可向外张开或向内收）
// 每种发型只需要给出「各个方位的发梢高度」，下缘再切出一缕缕的发尖，比拼几何体自然得多

type HairSpec = {
  /** 发壳半径（脸约 0.27） */
  r: number
  /** 后脑额外的蓬松量 */
  back?: number
  /** 头顶加高比例 */
  top?: number
  /** 球面部分一直包到的极角（π 的倍数），之后改为下垂 */
  tuck?: number
  /** 下垂部分每下降 1 单位向外张开多少，负数为向内收 */
  flare?: number
  thick?: number
  /** 方位角 phi 处（0 正前，±π 正后，正值偏向角色左侧 +x）发梢的 y */
  bottom: (phi: number) => number
  /** 半径扰动：卷发、波浪 */
  bump?: (phi: number, y: number, s: number) => number
}

const smooth = (t: number) => t * t * (3 - 2 * t)

/** 按 |phi|/π 在关键点之间平滑插值 */
function prof(phi: number, keys: [number, number][]) {
  const a = Math.abs(phi) / Math.PI
  if (a <= keys[0][0]) return keys[0][1]
  for (let i = 1; i < keys.length; i++) {
    const [a1, y1] = keys[i]
    const [a0, y0] = keys[i - 1]
    if (a <= a1) return y0 + (y1 - y0) * smooth((a - a0) / (a1 - a0))
  }
  return keys[keys.length - 1][1]
}

/** 发尖：point 为尖发梢、圆缺口（动漫刘海），round 为圆发梢、尖缺口（卷发、齐发） */
function locks(phi: number, width: number, depth: number, kind: 'point' | 'round' = 'point') {
  const v = Math.abs(Math.sin((Math.PI * phi) / width))
  return kind === 'point' ? depth * Math.pow(v, 0.8) : depth * (1 - Math.sqrt(1 - v))
}

function hairProfile(spec: HairSpec) {
  const top = spec.top ?? 1.03
  const tuck = Math.PI * (spec.tuck ?? 0.55)
  const flare = spec.flare ?? 0
  const R = (phi: number) => spec.r + (spec.back ?? 0) * smooth(Math.max(0, Math.abs(phi) / Math.PI - 0.35) / 0.65)
  // 弧长 s → 截面上的半径与高度
  const at = (phi: number, s: number) => {
    const r0 = R(phi)
    let y: number
    let r: number
    if (s <= r0 * tuck) {
      const th = s / r0
      y = r0 * Math.cos(th)
      r = r0 * Math.sin(th)
    } else {
      const d = s - r0 * tuck
      y = r0 * Math.cos(tuck) - d
      r = r0 * Math.sin(tuck) + flare * d
    }
    if (y > 0) y *= top
    if (spec.bump) r += spec.bump(phi, y, s)
    return { r, y }
  }
  // 发梢高度 y → 弧长 s
  const sOf = (phi: number, yb: number) => {
    const r0 = R(phi)
    const ys = Math.max(-1, Math.min(r0, yb > 0 ? yb / top : yb))
    if (ys >= r0 * Math.cos(tuck)) return r0 * Math.acos(Math.max(-1, Math.min(1, ys / r0)))
    return r0 * tuck + (r0 * Math.cos(tuck) - ys)
  }
  return { at, sOf }
}

/** 由截面函数生成一圈闭合的发壳（外表面 + 内表面 + 下缘） */
function shellGeo(p: ReturnType<typeof hairProfile>, sFrom: (phi: number) => number, sTo: (phi: number) => number, thick: number, lift = 0, cols = 96, rows = 24) {
  const pos: number[] = []
  const idx: number[] = []
  const v = new THREE.Vector3()
  const ring = (inner: boolean) => {
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
      const phi = -Math.PI + (Math.PI * 2 * j) / cols
      const a = sFrom(phi)
      const s = a + (sTo(phi) - a) * (i / rows)
      const { r, y } = p.at(phi, s)
      v.set(Math.sin(phi) * (r + lift), y, Math.cos(phi) * (r + lift))
      if (inner) {
        const len = v.length()
        if (len > 1e-4) v.multiplyScalar(Math.max(0.2, 1 - thick / len))
      }
      pos.push(v.x, v.y, v.z)
    }
  }
  ring(false)
  ring(true)
  const n = (rows + 1) * (cols + 1)
  const o = (i: number, j: number) => i * (cols + 1) + j
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    idx.push(o(i, j), o(i + 1, j), o(i, j + 1), o(i, j + 1), o(i + 1, j), o(i + 1, j + 1))
    idx.push(n + o(i, j), n + o(i, j + 1), n + o(i + 1, j), n + o(i, j + 1), n + o(i + 1, j + 1), n + o(i + 1, j))
  }
  for (let j = 0; j < cols; j++) {
    const a = o(rows, j)
    const b = o(rows, j + 1)
    idx.push(a, n + a, b, b, n + a, n + b)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** 沿曲线的锥形发束：根部粗、发梢收成尖；flat 把截面压扁成发片 */
function strandGeo(pts: THREE.Vector3[], radius: number, flat = 1, seg = 20, rad = 10) {
  const curve = new THREE.CatmullRomCurve3(pts)
  const frames = curve.computeFrenetFrames(seg, false)
  const pos: number[] = []
  const idx: number[] = []
  const p = new THREE.Vector3()
  for (let k = 0; k <= seg; k++) {
    const t = k / seg
    curve.getPointAt(t, p)
    const r = radius * Math.pow(Math.sin(Math.PI * (0.18 + 0.82 * t)), 0.75) + 0.002
    const N = frames.normals[k]
    const B = frames.binormals[k]
    for (let m = 0; m <= rad; m++) {
      const th = (m / rad) * Math.PI * 2
      const cx = Math.cos(th) * r
      const cy = Math.sin(th) * r * flat
      pos.push(p.x + N.x * cx + B.x * cy, p.y + N.y * cx + B.y * cy, p.z + N.z * cx + B.z * cy)
    }
  }
  const o = (k: number, m: number) => k * (rad + 1) + m
  for (let k = 0; k < seg; k++) for (let m = 0; m < rad; m++) {
    idx.push(o(k, m), o(k, m + 1), o(k + 1, m), o(k, m + 1), o(k + 1, m + 1), o(k + 1, m))
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

function addHair(head: THREE.Group, f: Figure, c: string, at: At) {
  const dark = shade(c, 0.8)
  const light = shade(c, 1.28)
  const tie = colorOf(CLOTH_COLORS, f.accColor)
  // 戴棒球帽、毛线帽时把头发收紧，免得从帽子里穿出来
  const hat = f.accessory === 'cap' || f.accessory === 'beanie'

  const shell = (spec: HairSpec, band = true) => {
    if (hat) {
      spec.r = Math.min(spec.r, 0.287)
      spec.back = 0
      spec.top = 1
    }
    const p = hairProfile(spec)
    at(head, shellGeo(p, () => 0, (phi) => p.sOf(phi, spec.bottom(phi)), spec.thick ?? 0.03), c)
    // 头顶高光环：像素画里头发最出彩的一笔
    if (band && !hat) {
      const r = spec.r
      const g = shellGeo(p, () => r * Math.PI * 0.19, (phi) => r * Math.PI * (0.25 + 0.035 * Math.abs(Math.sin(phi * 4.5))), 0.004, 0.004, 96, 3)
      at(head, g, light).userData.noOutline = true
    }
  }
  const strand = (pts: THREE.Vector3[], r: number, color = c, flat = 1) => at(head, strandGeo(pts, r, flat), color)
  // 耳前的两缕鬓发，扎头发的发型用来修饰脸型
  const sideLocks = (len = 0.3) => {
    for (const s of [-1, 1]) strand([V(0.24 * s, 0.1, 0.13), V(0.268 * s, -0.02, 0.135), V(0.262 * s, -0.12 - len * 0.3, 0.13), V(0.245 * s, -0.08 - len, 0.12)], 0.034, c, 0.55)
  }
  const scrunchie = (x: number, y: number, z: number, rx: number, ry: number) => {
    const m = at(head, new THREE.TorusGeometry(0.045, 0.02, 6, 12), tie, x, y, z)
    m.rotation.set(rx, ry, 0)
  }
  // 扎起来的发型：前面刘海，后面贴头皮收紧
  const tied: HairSpec = {
    r: 0.287, back: 0.01, tuck: 0.62, flare: -0.25,
    bottom: (phi) => prof(phi, [[0, 0.1], [0.2, 0.085], [0.3, 0.02], [0.42, -0.02], [0.62, -0.09], [1, -0.12]]) + locks(phi, 0.28, 0.045),
  }

  // 中分发缝：沿头顶正中的一条深色细线
  const part = (r: number, top = 1.03, to = 0.3) => {
    if (hat) return
    strand([0.03, 0.15, to].map((k) => V(0, (r + 0.004) * Math.cos(k * Math.PI) * top, (r + 0.004) * Math.sin(k * Math.PI))), 0.009, shade(c, 0.55))
  }

  // 每款发型都对照「修改处/发型」里的三视图设计稿
  switch (f.hair) {
    case 'bald':
      break
    case 'center':
      // 经典中分：额头正中分开，两侧刘海弧形垂到眼尾，后脑剪到颈部
      shell({
        r: 0.294, back: 0.02, top: 1.05, tuck: 0.58, flare: -0.12, thick: 0.035,
        bottom: (phi) => prof(phi, [[0, 0.17], [0.05, 0.12], [0.13, 0.03], [0.22, -0.01], [0.32, -0.04], [0.45, -0.06], [0.62, -0.12], [1, -0.18]]) + locks(phi, 0.14, 0.02, 'round'),
      })
      part(0.294, 1.05, 0.22)
      break
    case 'spiky': {
      // 美式前刺：两侧和后脑推短，头顶一簇簇往上、往前翘的尖发
      shell({ r: 0.284, thick: 0.015, top: 1.02, tuck: 0.6, flare: -0.2, bottom: (phi) => prof(phi, [[0, 0.14], [0.2, 0.12], [0.3, 0.05], [0.42, 0.0], [0.6, -0.08], [1, -0.15]]) }, false)
      if (hat) break
      const rows: [number, number[], THREE.Vector3][] = [
        [0.28, [-0.7, -0.35, 0, 0.35, 0.7], V(0, 1, 0.5)],
        [0.16, [-0.9, -0.45, 0, 0.45, 0.9], V(0, 1, 0.35)],
        [0.05, [0], V(0, 1, 0.2)],
        [0.3, [2.2, -2.2, Math.PI], V(0, 1.3, 0)],
      ]
      for (const [po, phis, lean] of rows) for (const ph of phis) {
        const th = po * Math.PI
        const n = V(Math.sin(ph) * Math.sin(th), Math.cos(th), Math.cos(ph) * Math.sin(th))
        const root = n.clone().multiplyScalar(0.25)
        const base = root.clone().addScaledVector(n, 0.06)
        const dir = n.clone().add(lean).normalize()
        const len = 0.11 + 0.05 * (1 - po * 2)
        strand([root, base, base.clone().addScaledVector(dir, len * 0.5), base.clone().addScaledVector(dir, len)], 0.055)
      }
      break
    }
    case 'slick':
      // 背头：额头全露，发际线处蓬起一道，往后梳顺贴到后颈
      shell({
        r: 0.293, back: 0.02, top: 1.1, tuck: 0.6, flare: -0.25, thick: 0.035,
        bottom: (phi) => prof(phi, [[0, 0.19], [0.15, 0.17], [0.27, 0.08], [0.36, 0.02], [0.48, -0.03], [0.65, -0.1], [0.92, -0.17], [1, -0.2]]),
        bump: (phi, y, s) => 0.04 * Math.pow(Math.max(0, Math.cos(phi)), 1.5) * Math.sin(Math.PI * Math.max(0, Math.min(1, (s - 0.05) / 0.32))),
      })
      break
    case 'afro': {
      // 圆爆炸头：整颗头包在一团圆滚滚的小卷里
      shell({
        r: 0.33, back: 0.02, top: 1.1, tuck: 0.56, flare: -0.45, thick: 0.05,
        bottom: (phi) => prof(phi, [[0, 0.1], [0.2, 0.08], [0.32, 0.0], [0.45, -0.06], [0.6, -0.1], [1, -0.16]]) + locks(phi, 0.12, 0.03, 'round'),
        bump: (phi, y, s) => 0.02 * Math.sin(phi * 11) * Math.sin(s * 28),
      }, false)
      if (hat) break
      for (let k = 0; k < 44; k++) {
        const yy = 1 - (k / 44) * 1.15
        const rr = Math.sqrt(Math.max(0, 1 - yy * yy))
        const a = k * 2.399
        if (Math.cos(a) > 0.5 && yy < 0.35) continue // 不挡脸
        at(head, new THREE.SphereGeometry(0.058, 8, 6), k % 3 ? c : dark, Math.sin(a) * rr * 0.335, yy * 0.335 * 1.1, Math.cos(a) * rr * 0.335)
      }
      break
    }
    case 'dreads': {
      // 嘻哈脏辫：从头顶散开一圈细辫子，前面垂到眉上，侧面和后面垂到下颌
      shell({ r: 0.288, thick: 0.02, top: 1.04, tuck: 0.58, flare: -0.2, bottom: (phi) => prof(phi, [[0, 0.12], [0.3, 0.06], [0.45, -0.02], [1, -0.08]]) }, false)
      const n = 26
      const sph = (r: number, th: number, phi: number) => V(Math.sin(phi) * Math.sin(th) * r, Math.cos(th) * r, Math.cos(phi) * Math.sin(th) * r)
      for (let k = 0; k < n; k++) {
        const phi = -Math.PI + ((k + 0.5) * Math.PI * 2) / n
        const end = prof(phi, [[0, 0.075], [0.25, 0.0], [0.45, -0.12], [1, -0.18]]) + (k % 2 ? 0.03 : 0)
        const out = 0.3 + 0.012 * (k % 3)
        const p0 = sph(0.27, (hat ? 0.42 : 0.12) * Math.PI, phi)
        const p1 = sph(0.31, (hat ? 0.46 : 0.32) * Math.PI, phi)
        const mid = (p1.y + end) / 2
        const p2 = V(Math.sin(phi) * out, mid, Math.cos(phi) * out)
        const p3 = V(Math.sin(phi) * out * 0.97, end, Math.cos(phi) * out * 0.97)
        strand([p0, p1, p2, p3], 0.03, k % 2 ? c : dark)
      }
      if (!hat) for (let k = 0; k < 6; k++) {
        const phi = (k / 6) * Math.PI * 2
        const p0 = sph(0.27, 0.06 * Math.PI, phi)
        strand([p0, sph(0.33, 0.1 * Math.PI, phi), sph(0.37, 0.14 * Math.PI, phi)], 0.03)
      }
      break
    }
    case 'high-pony':
      // 高马尾：碎刘海，头发全部拢到后脑高处，马尾先上扬再垂到背上
      shell({ ...tied, bottom: (phi) => prof(phi, [[0, 0.09], [0.18, 0.075], [0.28, 0.02], [0.42, -0.02], [0.62, -0.06], [1, -0.06]]) + locks(phi, 0.22, 0.05) })
      sideLocks(0.26)
      strand([V(0, 0.25, -0.18), V(0, 0.33, -0.3), V(0, 0.2, -0.43), V(0.01, -0.1, -0.44), V(0.02, -0.4, -0.38), V(0.03, -0.6, -0.3)], 0.09)
      scrunchie(0, 0.26, -0.2, 0.65, 0)
      break
    case 'low-pony':
      // 低马尾：空气刘海，长鬓发，在后颈扎一束垂下
      shell({ ...tied, bottom: (phi) => prof(phi, [[0, 0.09], [0.2, 0.07], [0.3, 0.0], [0.42, -0.05], [0.62, -0.13], [1, -0.17]]) + locks(phi, 0.24, 0.045) })
      sideLocks(0.32)
      strand([V(0, -0.12, -0.27), V(0, -0.2, -0.3), V(0.01, -0.38, -0.29), V(0.02, -0.6, -0.24)], 0.075)
      scrunchie(0, -0.13, -0.275, Math.PI / 2 - 0.2, 0)
      break
    case 'twintails':
      // 双马尾：中分，耳朵上方两侧各扎一束，长长垂到腰
      shell({ ...tied })
      sideLocks(0.2)
      part(0.287, 1.03, 0.2)
      for (const s of [-1, 1]) {
        strand([V(0.25 * s, 0.14, -0.06), V(0.37 * s, 0.1, -0.08), V(0.43 * s, -0.15, -0.08), V(0.4 * s, -0.45, -0.04), V(0.36 * s, -0.72, 0)], 0.075)
        scrunchie(0.27 * s, 0.14, -0.065, 0, (Math.PI / 2) * s)
      }
      break
    case 'top-bun': {
      // 高颅顶丸子头：半扎发，头顶一个圆丸子，其余头发披到肩上
      shell({
        r: 0.296, back: 0.02, tuck: 0.5, flare: 0.05, thick: 0.035,
        bottom: (phi) => prof(phi, [[0, 0.09], [0.2, 0.07], [0.29, -0.04], [0.36, -0.34], [0.55, -0.4], [1, -0.46]]) + locks(phi, 0.22, 0.05),
      })
      if (hat) break
      const bun = at(head, new THREE.SphereGeometry(0.12, 16, 12), c, 0, 0.35, -0.06)
      bun.scale.set(1, 0.9, 1)
      at(head, new THREE.SphereGeometry(0.04, 8, 6), light, -0.04, 0.42, 0).userData.noOutline = true
      scrunchie(0, 0.27, -0.05, Math.PI / 2 - 0.3, 0)
      break
    }
    case 'straight':
      // 披肩黑长直：中分无刘海，顺直垂到肩下，发尾齐
      shell({ r: 0.298, back: 0.015, tuck: 0.5, flare: 0.03, thick: 0.035, bottom: (phi) => prof(phi, [[0, 0.17], [0.05, 0.12], [0.18, 0.0], [0.26, -0.4], [1, -0.48]]) + locks(phi, 0.1, 0.01, 'round') })
      part(0.298, 1.03, 0.24)
      break
    case 'layered':
      // 波浪长发：空气刘海，肩下的发尾一层层外翻成波浪
      shell({
        r: 0.302, back: 0.025, tuck: 0.5, flare: 0.12, thick: 0.035,
        bottom: (phi) => prof(phi, [[0, 0.085], [0.2, 0.07], [0.28, -0.04], [0.35, -0.38], [0.55, -0.44], [1, -0.5]]) + locks(phi, 0.26, 0.05, 'round'),
        bump: (phi, y) => (y < -0.05 ? 0.024 * Math.sin(-y * 26 + phi * 3) * Math.min(1, (-y - 0.05) * 8) : 0),
      })
      break
    case 'short-bob':
      // 减龄短发：碎刘海，齐下巴的短发，发梢略微内扣
      shell({ r: 0.3, back: 0.02, top: 1.05, tuck: 0.5, flare: 0.02, thick: 0.035, bottom: (phi) => prof(phi, [[0, 0.07], [0.2, 0.06], [0.28, -0.04], [0.34, -0.19], [0.6, -0.2], [1, -0.2]]) + locks(phi, 0.18, 0.04) })
      break
    case 'fluffy':
      // 蓬松短发：头顶蓬起，发尾到锁骨，乱乱地往外翘
      shell({
        r: 0.31, back: 0.03, top: 1.07, tuck: 0.5, flare: 0.22, thick: 0.04,
        bottom: (phi) => prof(phi, [[0, 0.08], [0.2, 0.065], [0.28, -0.04], [0.35, -0.24], [0.6, -0.28], [1, -0.3]]) + locks(phi, 0.2, 0.06),
        bump: (phi, y, s) => 0.012 * Math.sin(phi * 10 + s * 14) + (y < -0.1 ? 0.02 * Math.sin(-y * 30 + phi * 4) : 0),
      })
      break
    default:
      // 微分碎盖：碎刘海垂到眉上，头顶蓬松，脸侧两缕尖鬓角
      shell({
        r: 0.296, back: 0.025, top: 1.07, tuck: 0.58, flare: -0.15, thick: 0.035,
        bottom: (phi) => prof(phi, [[0, 0.06], [0.14, 0.07], [0.24, 0.03], [0.32, -0.05], [0.46, -0.07], [0.62, -0.12], [1, -0.17]]) + locks(phi, 0.16, 0.06),
        bump: (phi, y, s) => 0.008 * Math.sin(phi * 13 + s * 20),
      })
      for (const s of [-1, 1]) strand([V(0.25 * s, 0.06, 0.12), V(0.265 * s, -0.04, 0.125), V(0.255 * s, -0.13, 0.11)], 0.025, c, 0.5)
  }
}

function addAccessory(head: THREE.Group, body: THREE.Group, f: Figure, c: string, at: At) {
  switch (f.accessory) {
    case 'glasses':
      for (const s of [-1, 1]) {
        const ring = at(head, new THREE.TorusGeometry(0.058, 0.008, 6, 20), '#3a2828', 0.1 * s, -0.02, 0.255)
        ring.rotation.y = 0.3 * s
        ring.userData.noOutline = true
      }
      at(head, new THREE.BoxGeometry(0.05, 0.008, 0.008), '#3a2828', 0, -0.01, 0.265).userData.noOutline = true
      break
    case 'cap': {
      const dome = at(head, new THREE.SphereGeometry(0.29, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), c, 0, 0.04, 0)
      dome.scale.set(1.02, 0.95, 1.02)
      const brim = at(head, new THREE.CylinderGeometry(0.16, 0.16, 0.025, 20, 1, false, -Math.PI / 2, Math.PI), shade(c, 0.85), 0, 0.12, 0.2)
      brim.scale.set(1.3, 1, 1)
      brim.rotation.x = 0.15
      at(head, new THREE.SphereGeometry(0.025, 8, 8), shade(c, 0.85), 0, 0.33, 0)
      break
    }
    case 'beret': {
      const b = at(head, new THREE.SphereGeometry(0.27, 20, 12), c, -0.04, 0.24, -0.02)
      b.scale.set(1.12, 0.32, 1.08)
      b.rotation.z = 0.2
      at(head, new THREE.CylinderGeometry(0.012, 0.012, 0.05), shade(c, 0.7), -0.07, 0.33, -0.02)
      break
    }
    case 'beanie':
      at(head, new THREE.SphereGeometry(0.295, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.4), c, 0, 0.06, 0)
      at(head, new THREE.CylinderGeometry(0.285, 0.285, 0.08, 24), shade(c, 0.82), 0, 0.11, 0).rotation.x = -0.1
      at(head, new THREE.SphereGeometry(0.07, 10, 10), '#fbfaf6', 0, 0.36, 0)
      break
    case 'headphones': {
      at(head, new THREE.TorusGeometry(0.3, 0.022, 8, 24, Math.PI), c, 0, 0.02, -0.02)
      for (const s of [-1, 1]) {
        const cup = at(head, new THREE.CylinderGeometry(0.08, 0.08, 0.06, 16), shade(c, 0.85), 0.29 * s, -0.02, 0)
        cup.rotation.z = Math.PI / 2
      }
      break
    }
    case 'bow':
      for (const s of [-1, 1]) {
        const w = at(head, new THREE.ConeGeometry(0.07, 0.13, 10), c, 0.18 + 0.065 * s, 0.25, -0.08)
        w.rotation.z = (Math.PI / 2) * s
      }
      at(head, new THREE.SphereGeometry(0.035, 8, 8), shade(c, 0.8), 0.18, 0.25, -0.08)
      break
    case 'flower':
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2
        at(head, new THREE.SphereGeometry(0.03, 8, 8), c, 0.22 + Math.cos(a) * 0.035, 0.17 + Math.sin(a) * 0.035, 0.12)
      }
      at(head, new THREE.SphereGeometry(0.024, 8, 8), '#f5d66c', 0.22, 0.17, 0.135)
      break
  }

  switch (f.bag) {
    case 'backpack':
      at(body, new THREE.CapsuleGeometry(0.13, 0.12, 4, 12), c, 0, 0.9, -0.2).scale.set(1.05, 1, 0.55)
      at(body, new THREE.BoxGeometry(0.16, 0.1, 0.04), shade(c, 0.85), 0, 0.82, -0.27)
      for (const s of [-1, 1]) at(body, new THREE.BoxGeometry(0.03, 0.3, 0.27), shade(c, 0.75), 0.11 * s, 0.92, -0.02).userData.noOutline = true
      break
    case 'tote': {
      at(body, new THREE.BoxGeometry(0.22, 0.24, 0.05), c === '#fbfaf6' ? '#f4ecdc' : c, 0.25, 0.68, 0.02).rotation.z = 0.08
      const strap = at(body, new THREE.BoxGeometry(0.02, 0.36, 0.02), shade(c, 0.75), 0.22, 0.94, 0.02)
      strap.rotation.z = 0.15
      strap.userData.noOutline = true
      break
    }
    case 'satchel': {
      at(body, new THREE.BoxGeometry(0.18, 0.13, 0.06), c, -0.17, 0.66, 0.1)
      const strap = at(body, new THREE.BoxGeometry(0.025, 0.55, 0.02), shade(c, 0.7), 0, 0.88, 0.132)
      strap.rotation.z = 0.62
      strap.userData.noOutline = true
      break
    }
  }
}

