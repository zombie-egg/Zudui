import * as THREE from 'three'

import { canvasTexture, FONT, shade } from './kit'
import { PixelPass } from './pixel'
import { palm, ltree, shrub } from './world-campus-kit'
import { ball, bench, box, bush, cyl, fence, flat, flowers, grp, lampPost, put, rbox, texMat, type Ctx } from './world-kit'
import { grassTex, petalTex, roadTex, sidewalkTex } from './world-textures'

// 封面：用大厅同一套积木、灯光和像素后期，重搭照片里的试验区地标（石阵 + 五根旗杆 + 题字矮墙）
// 这样封面与进入后的大厅是同一种画风，而不是一张滤镜处理过的照片

const PPU = 20 // 与大厅相同的像素密度
const SUN_DIR = new THREE.Vector3(10, 18, 8).normalize()
const SIGN = '海南自由贸易港陵水黎安国际教育创新试验区'

export class CoverScene {
  private renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'low-power' })
  private scene = new THREE.Scene()
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200)
  private pixel = new PixelPass({ edge: 0.35, levels: 24, ink: '#3b2a2e' })
  private ctx: Ctx
  private ro: ResizeObserver
  private raf = 0
  private clock = new THREE.Timer()
  private disposed = false

  constructor(private host: HTMLElement) {
    this.renderer.setPixelRatio(1)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.NoToneMapping
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.BasicShadowMap
    this.renderer.domElement.className = 'hall-cover-canvas'
    host.appendChild(this.renderer.domElement)

    const root = new THREE.Group()
    this.scene.add(root)
    this.ctx = { root, parent: root, ox: 0, oz: 0, colliders: [], geos: [], mats: [], textures: [], tickers: [], fades: [], glows: new Map(), doors: [], labels: [] }
    this.sky()
    this.lights()
    this.build()

    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(host)
    this.resize()
    this.loop()
  }

  // 天空：上方是大厅玻璃的浅蓝，往下过渡到大厅背景的暖桃色；像素后期会把渐变量化成带抖动的色阶
  private sky() {
    const tex = canvasTexture(4, 256, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 256)
      g.addColorStop(0, '#a9d2f0')
      g.addColorStop(0.45, '#d9ecf2')
      g.addColorStop(0.78, '#fbeed2')
      g.addColorStop(1, '#f6dcb8')
      c.fillStyle = g
      c.fillRect(0, 0, 4, 256)
    })
    this.ctx.textures.push(tex)
    this.scene.background = tex
    this.scene.fog = new THREE.Fog('#f6dcb8', 95, 170)
  }

  private lights() {
    // 与大厅一致的午后暖阳
    this.scene.add(new THREE.HemisphereLight('#fff3dc', '#c9b98a', 1.55))
    const sun = new THREE.DirectionalLight('#ffd9a8', 2.4)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    const s = sun.shadow.camera
    s.left = -18
    s.right = 18
    s.top = 18
    s.bottom = -18
    s.near = 1
    s.far = 60
    sun.shadow.bias = -0.0008
    sun.shadow.normalBias = 0.03
    sun.target.position.set(0, 0, 0)
    sun.position.copy(SUN_DIR).multiplyScalar(26)
    this.scene.add(sun, sun.target)
  }

  private build() {
    const ctx = this.ctx
    const T = ctx.tickers

    // ——— 地面：草坪、人行道、马路 ———
    // 草坪只铺到石阵后面不远处，再往后就是天空，不然俯视时草地会把天和云挡住
    flat(ctx, 90, 20, texMat(ctx, grassTex(22, 5)), 0, 0, -2)
    flat(ctx, 90, 2.2, texMat(ctx, sidewalkTex(45, 1)), 0, 0.02, 9.1)
    flat(ctx, 90, 6, texMat(ctx, roadTex(90)), 0, 0.01, 13.2)
    box(ctx, 90, 0.18, 0.3, '#e8e1d3', 0, 0.09, 10.25)
    // 马路对面（镜头这一侧）的人行道一直铺到画面底部，竖屏也不会露出空白
    flat(ctx, 90, 2.6, texMat(ctx, sidewalkTex(45, 1)), 0, 0.02, 17.5)
    box(ctx, 90, 0.18, 0.3, '#e8e1d3', 0, 0.09, 16.2)
    flat(ctx, 120, 120, texMat(ctx, grassTex(30, 30)), 0, 0, 78.8)
    // 近处的街边：路灯、长椅、椰子树和花丛，竖屏时填满画面下半部分
    for (let x = -24; x <= 24; x += 8) lampPost(ctx, x, 18.4)
    for (const x of [-12, 4, 20]) bench(ctx, x, 19.6, Math.PI)
    for (const [x, z, k] of [[-18, 23, 1.3], [-6, 26, 1.4], [9, 22.5, 1.2], [17, 27, 1.35], [-27, 27, 1.3], [27, 23, 1.25]] as const) palm(ctx, x, z, k, false)
    for (let x = -26; x <= 26; x += 3.4) bush(ctx, x, 20.6 + Math.sin(x) * 0.4, 0.85, Math.round(x) % 2 ? '#79c27b' : '#6db874')
    for (let i = 0; i < 10; i++) flowers(ctx, -22 + i * 5, 22 + (i % 3) * 1.6, 8, 0.8)
    // 地平线：一排远处的树把草坪边缘藏起来
    for (let x = -30; x <= 30; x += 2.6) ltree(ctx, x, -11 + Math.sin(x * 1.7) * 0.6, 1.2 + (Math.abs(x * 3) % 4) * 0.12, ['#4f9d51', '#5fae5c', '#73bd63'], false)
    // 草坪前的蓝绿色栏杆（照片里的护栏）
    fence(ctx, -30, 7.6, 30, 7.6, '#4ba9a2')

    // ——— 中央花坛：椭圆形的土台 + 小黄花 ———
    const bed = put(ctx, new THREE.CylinderGeometry(1, 1.06, 0.5, 28), '#86b955', 0, 0.25, 0.2)
    bed.scale.set(8.5, 1, 3.2)
    for (let i = 0; i < 7; i++) flowers(ctx, -6 + i * 2, 2.4 + Math.sin(i) * 0.3, 7, 0.7)

    // ——— 题字：照片里一个个立在草坪上的大字。每个字是一块奶油色字砖，沿弧形矮台排开，正面刻深棕色字 ———
    const n = SIGN.length
    const step = 0.7
    const arc = (x: number) => 4.1 - x * x * 0.012
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * step
      const g = grp(ctx, x, arc(x), Math.atan(x * 0.024))
      rbox(ctx, 0.64, 0.8, 0.2, 0.05, '#fbf5e6', 0, 0.62, 0, g)
      const tex = canvasTexture(64, 64, (c) => {
        c.fillStyle = '#fbf5e6'
        c.fillRect(0, 0, 64, 64)
        c.fillStyle = '#5b3a2e'
        c.font = `900 54px ${FONT}`
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillText(SIGN[i], 32, 35)
      })
      const face = put(ctx, new THREE.PlaneGeometry(0.6, 0.6), texMat(ctx, tex), 0, 0.64, 0.105, g)
      face.castShadow = false
      face.userData.noOutline = true
    }
    // 字砖下面的弧形矮台：赭石色台面 + 一排小黄花
    for (let i = -16; i <= 16; i++) {
      const x = i * 0.47
      const seg = box(ctx, 0.5, 0.22, 0.62, i % 2 ? '#c98a5a' : '#c49a6c', x, 0.11, arc(x))
      seg.rotation.y = Math.atan(x * 0.024)
    }
    for (let i = 0; i < 9; i++) flowers(ctx, -7.2 + i * 1.8, arc(-7.2 + i * 1.8) + 0.65, 5, 0.35)

    // ——— 石阵：中间最高的立石，两侧各一块，前面散落几块小石头 ———
    const rocks: [number, number, number, number, number, string][] = [
      [0, 0.6, 1.25, 4.4, 1.05, '#bfa78a'],
      [-2.1, 0.9, 0.95, 2.7, 0.85, '#b39b7d'],
      [2.15, 0.7, 1.0, 3.0, 0.85, '#c4ad90'],
      [-3.6, 1.6, 0.8, 1.5, 0.7, '#a98f72'],
      [3.7, 1.5, 0.85, 1.6, 0.7, '#b39b7d'],
      [-1.0, 1.9, 0.7, 1.1, 0.6, '#c4ad90'],
      [1.2, 2.0, 0.65, 1.0, 0.6, '#a98f72'],
    ]
    rocks.forEach(([x, z, r, h, d, c], i) => {
      const m = put(ctx, new THREE.IcosahedronGeometry(1, 1), c, x, h / 2 + 0.3, z)
      m.scale.set(r, h / 2, d)
      m.rotation.y = i * 0.9
      // 石面上的浅色高光块，避免一整块死色
      const hl = put(ctx, new THREE.IcosahedronGeometry(1, 0), shade(c, 1.12), x - r * 0.25, h * 0.62 + 0.3, z + d * 0.55)
      hl.scale.set(r * 0.4, h * 0.18, 0.2)
      hl.userData.noOutline = true
    })

    // ——— 五根旗杆：中间是红旗，两侧是黄旗，旗面一格一格地飘 ———
    const poles = [
      { x: -2.6, h: 7.4, c: '#f6c945' },
      { x: -1.3, h: 7.9, c: '#f39a5b' },
      { x: 0, h: 8.6, c: '#d8453b' },
      { x: 1.3, h: 7.9, c: '#f39a5b' },
      { x: 2.6, h: 7.4, c: null },
    ]
    for (const p of poles) {
      const g = grp(ctx, p.x, -1.4)
      cyl(ctx, 0.07, 0.09, p.h, '#f4f1ea', 0, p.h / 2, 0, 6, g)
      ball(ctx, 0.13, '#f5d66c', 0, p.h + 0.08, 0, g)
      if (!p.c) continue
      const segs: THREE.Mesh[] = []
      for (let i = 0; i < 5; i++) {
        const s = box(ctx, 0.3, 0.8, 0.06, i % 2 ? shade(p.c, 0.94) : p.c, 0.22 + i * 0.3, p.h - 0.45, 0, g)
        s.castShadow = false
        segs.push(s)
      }
      const off = p.x
      T.push((t) => segs.forEach((s, i) => {
        s.position.z = Math.sin(t * 3.2 - i * 0.9 + off) * 0.06 * i
        s.position.y = p.h - 0.45 - Math.sin(t * 3.2 - i * 0.9 + off) * 0.03 * i
      }))
    }

    // ——— 后排的椰子树、圆树与灌木，两侧远处一排小旗 ———
    const back: [number, number, number, 'palm' | 'tree'][] = [
      [-12, -5, 1.25, 'palm'], [-9, -7, 1.05, 'tree'], [-7, -3.6, 1.15, 'palm'], [-5.2, -6, 1.2, 'tree'],
      [5.4, -5.5, 1.25, 'tree'], [7.4, -3.4, 1.2, 'palm'], [9.6, -7, 1.05, 'tree'], [12.4, -4.6, 1.3, 'palm'],
      [-16, -8, 1.1, 'tree'], [16.5, -8.5, 1.1, 'tree'], [-19, -4, 1.2, 'palm'], [19.5, -4.5, 1.2, 'palm'],
    ]
    for (const [x, z, s, k] of back) {
      if (k === 'palm') palm(ctx, x, z, s, false)
      else ltree(ctx, x, z, s, undefined, false)
    }
    for (let x = -22; x <= 22; x += 2.2) if (Math.abs(x) > 4.5) bush(ctx, x, 0.4 + Math.sin(x) * 0.6, 0.9 + (Math.abs(x * 7) % 3) * 0.1, x % 4.4 ? '#79c27b' : '#6db874')
    for (let i = 0; i < 6; i++) shrub(ctx, -15 + i * 6, 5.8, 0.8)
    const sideFlags = ['#e98c6e', '#fbfaf6', '#5179bd', '#f6c945', '#d8453b', '#4ba9a2']
    for (let i = 0; i < 6; i++) {
      for (const side of [-1, 1]) {
        const x = side * (8 + i * 2.3)
        const z = -2 - i * 0.6
        cyl(ctx, 0.04, 0.05, 4.2, '#f4f1ea', x, 2.1, z, 5)
        const f = box(ctx, 0.9, 0.55, 0.05, sideFlags[(i + (side > 0 ? 3 : 0)) % 6], x + 0.47 * side, 3.85, z)
        f.castShadow = false
        T.push((t) => { f.rotation.y = Math.sin(t * 2.4 + i + side) * 0.18 })
      }
    }

    // ——— 天上的云：大厅里同款的圆球团子，慢慢向右飘 ———
    const clouds: [number, number, number, number][] = [[-16, 8.2, -26, 1.2], [-2, 9.6, -30, 1.4], [11, 7.6, -24, 1.0], [23, 9.2, -28, 1.3], [-29, 7.2, -22, 0.95], [35, 7.8, -24, 1.0], [4, 11.6, -30, 1.0], [-22, 12, -30, 0.9]]
    for (const [x, y, z, s] of clouds) {
      const g = new THREE.Group()
      g.position.set(x, y, z)
      g.scale.setScalar(s)
      ctx.root.add(g)
      const puffs: [number, number, number][] = [[0, 0, 1.4], [1.5, -0.3, 1.1], [-1.5, -0.35, 1.05], [0.7, 0.8, 1.0], [-0.6, 0.7, 0.9], [2.6, -0.5, 0.75], [-2.6, -0.55, 0.7]]
      for (const [px, py, r] of puffs) {
        const b = ball(ctx, r, py > 0 ? '#fffbef' : '#fbf1dc', px, py, 0, g)
        b.castShadow = false
        b.receiveShadow = false
      }
      const speed = 0.25 + s * 0.1
      T.push((_, dt) => {
        g.position.x += speed * dt
        if (g.position.x > 40) g.position.x = -40
      })
    }

    // ——— 飘落的花瓣（与大厅相同的贴图） ———
    const petalCount = 60
    const pos = new Float32Array(petalCount * 3)
    const seeds: number[] = []
    for (let i = 0; i < petalCount; i++) {
      pos.set([(Math.random() - 0.5) * 40, Math.random() * 14, -4 + Math.random() * 14], i * 3)
      seeds.push(Math.random() * 10)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const tex = petalTex()
    const mat = new THREE.PointsMaterial({ size: 4, map: tex, transparent: true, depthWrite: false, sizeAttenuation: false })
    const petals = new THREE.Points(geo, mat)
    petals.frustumCulled = false
    ctx.root.add(petals)
    ctx.geos.push(geo)
    ctx.mats.push(mat)
    ctx.textures.push(tex)
    T.push((t, dt) => {
      for (let i = 0; i < petalCount; i++) {
        const k = i * 3
        const s = seeds[i]
        pos[k] += (Math.sin(t * 0.8 + s) * 0.4 + 0.45) * dt
        pos[k + 1] -= (0.5 + (s % 1) * 0.3) * dt
        pos[k + 2] += Math.cos(t * 0.6 + s) * 0.3 * dt
        if (pos[k + 1] < 0) pos.set([(Math.random() - 0.5) * 40, 12 + Math.random() * 3, -4 + Math.random() * 14], k)
      }
      geo.attributes.position.needsUpdate = true
    })
  }

  private resize() {
    const w = this.host.clientWidth
    const h = this.host.clientHeight
    if (!w || !h) return
    // 至少看到宽 16.5、高 15 个世界单位：整排题字 + 石阵 + 旗杆都在画面里
    // 像素颗粒与大厅一致；竖屏放不下时宁可颗粒细一点，也要保证每个字有 15 像素以上，认得清
    const unitsPerCss = Math.max(16.5 / w, 15 / h)
    const scale = Math.max(1, Math.min(Math.round(1 / (unitsPerCss * PPU)), Math.floor(0.7 / (unitsPerCss * 15))))
    const pw = Math.ceil(w / scale)
    const ph = Math.ceil(h / scale)
    const texel = unitsPerCss * scale
    this.renderer.setSize(pw, ph, false)
    const el = this.renderer.domElement
    el.style.width = `${pw * scale}px`
    el.style.height = `${ph * scale}px`
    this.pixel.setSize(pw, ph)
    // 宽屏：地标稍偏下，上方留天空；竖屏：画面很高，把地标放在中间偏下，下面是马路
    const viewH = ph * texel
    const cy = w >= h ? 2.4 + viewH * 0.1 : 2 + viewH * 0.06
    this.camera.left = (-pw * texel) / 2
    this.camera.right = (pw * texel) / 2
    this.camera.top = (ph * texel) / 2 + cy
    this.camera.bottom = (-ph * texel) / 2 + cy
    this.camera.updateProjectionMatrix()
  }

  private loop = () => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.loop)
    this.clock.update()
    const dt = Math.min(this.clock.getDelta(), 0.05)
    const t = this.clock.getElapsed()
    for (const tick of this.ctx.tickers) tick(t, dt)
    // 略带俯角、稍微侧一点的正面视角：既像照片的构图，又保留大厅 2.5D 的立体感
    const yaw = 0.1
    const pitch = 0.16
    this.camera.position.set(Math.sin(yaw) * Math.cos(pitch) * 50, Math.sin(pitch) * 50, Math.cos(yaw) * Math.cos(pitch) * 50)
    this.camera.lookAt(0, 0, 0)
    this.camera.updateMatrixWorld()
    this.pixel.render(this.renderer, this.scene, this.camera)
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    for (const g of this.ctx.geos) g.dispose()
    for (const m of this.ctx.mats) m.dispose()
    for (const t of this.ctx.textures) t.dispose()
    this.pixel.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
