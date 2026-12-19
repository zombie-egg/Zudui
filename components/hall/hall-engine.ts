import * as THREE from 'three'
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js'

import type { HallPlayer } from '@/lib/figure'
import { OUTDOOR, ZONES, inside, spawnOf, zoneAt, type RoomId, type ZoneId } from '@/lib/hall-zones'
import { emojiOf } from '@/lib/emoji'
import { buildCharacter, type Character } from './character'
import { BasketballScene, type FrameDriver } from './basketball-scene'
import { freeSpot, resolveCollisions } from './kit'
import { PixelPass } from './pixel'
import { buildWorld } from './world'
import type { Door } from './world-kit'

const SPEED = 4.6
/** 广场中心的石墩（与 world-campus.ts 里 plazaRing 的石墩位置一致） */
const AGENT_STONE = { x: 0, z: 0.3, near: 3.2 }
const RADIUS = 0.32
const VIEW = 19 // 竖屏时可见的世界高度
const SUN_DIR = new THREE.Vector3(10, 18, 8).normalize() // 指向太阳的方向
const PPU = 20 // 每世界单位的目标像素数：人物约 34 像素高，接近掌机像素小人的尺寸

type Avatar = {
  player: HallPlayer
  char: Character
  label: CSS2DObject
  bubble: HTMLDivElement
  bubbleUntil: number
  /** 已经播放过的远端表情时间戳，同一个表情只播一次 */
  emoteAt: number
  target: THREE.Vector3
  key: string
  speed: number
}

export type EngineEvents = {
  onSelect: (id: string) => void
  onNearby: (id: string | null) => void
  onZone: (id: ZoneId | null) => void
  onTeleport: (id: ZoneId) => void
  /** 点击了广场中心的智能体石墩 */
  onAgent: () => void
  /** 穿过门口（进楼 / 出门）之后 */
  onDoor: () => void
}


function figureKey(p: HallPlayer) {
  return p.figure ? JSON.stringify(p.figure) : 'gray'
}

// 大厅渲染引擎：React 只负责外壳和面板，场景、角色、摇杆输入和插值都在这里
export class HallEngine {
  private renderer: THREE.WebGLRenderer
  private labels: CSS2DRenderer
  private scene = new THREE.Scene()
  private camera: THREE.OrthographicCamera
  private world = buildWorld()
  private clock = new THREE.Timer()
  private avatars = new Map<string, Avatar>()
  private raf = 0
  private paused = false
  private drawMap?: (x: number, z: number, dir: number) => void
  private me = ''
  private input = new THREE.Vector2()
  private ro: ResizeObserver
  private camTarget = new THREE.Vector3()
  private nearby: string | null = null
  private zone: ZoneId | null | undefined = undefined
  private raycaster = new THREE.Raycaster()
  private disposed = false
  private lowPower: boolean
  private sun!: THREE.DirectionalLight
  private zoneLabels: CSS2DObject[] = []
  private ring: THREE.Mesh
  private texel = 0.05
  private scale = 1
  // 名牌、名字用的相机：不做像素吸附，文字跟着镜头连续移动，不会被取整两次而抖动
  private labelCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200)
  private pixel = new PixelPass({ edge: 0.35, levels: 24, ink: '#3b2a2e' })
  private ringT = 1
  private doorTag: CSS2DObject
  private door: Door | null = null
  private agentTag: CSS2DObject
  private nearAgent = false
  private indoor = false
  private basketball: BasketballScene | null = null

  constructor(private host: HTMLElement, private events: EngineEvents) {
    this.lowPower = (navigator.hardwareConcurrency ?? 8) <= 4
    // 像素画：低分辨率画面放大显示，画布本身不需要高清和抗锯齿
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(1)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.NoToneMapping
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.BasicShadowMap
    this.renderer.domElement.className = 'hall-canvas'
    host.appendChild(this.renderer.domElement)

    this.labels = new CSS2DRenderer()
    this.labels.domElement.className = 'hall-labels'
    host.appendChild(this.labels.domElement)

    this.scene.background = new THREE.Color('#f6dcb8')
    this.scene.fog = new THREE.Fog('#f4d9b6', 50, 90)

    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200)
    this.scene.add(this.world.group)
    this.lights()
    this.zoneTags()
    this.buildingTags()

    // 门口的「进入 / 出门」按钮：走到门边才出现
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'hall-door'
    btn.addEventListener('pointerdown', (e) => e.stopPropagation())
    btn.addEventListener('click', (e) => {
      e.stopPropagation()
      this.useDoor()
    })
    this.doorTag = new CSS2DObject(btn)
    this.doorTag.center.set(0.5, 1)
    this.doorTag.visible = false
    this.scene.add(this.doorTag)

    // 广场中心石墩：走近时提示点击，点击后打开智能体入口
    const agentBtn = document.createElement('button')
    agentBtn.type = 'button'
    agentBtn.className = 'hall-door hall-agent'
    agentBtn.innerHTML = '<span aria-hidden="true">🤖</span>点我召唤智能体'
    agentBtn.addEventListener('pointerdown', (e) => e.stopPropagation())
    agentBtn.addEventListener('click', (e) => {
      e.stopPropagation()
      this.events.onAgent()
    })
    this.agentTag = new CSS2DObject(agentBtn)
    this.agentTag.center.set(0.5, 1)
    this.agentTag.position.set(AGENT_STONE.x, 1.6, AGENT_STONE.z)
    this.agentTag.visible = false
    this.scene.add(this.agentTag)
    window.addEventListener('keydown', this.onKey)

    // 传送时脚下的光圈
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.6, 16), new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0, depthWrite: false }))
    this.ring.rotation.x = -Math.PI / 2
    this.ring.position.y = 0.1
    this.scene.add(this.ring)

    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(host)
    this.resize()
    this.loop()
  }

  private lights() {
    // 午后暖阳：天光偏奶油，地面反光偏暖绿，阳光带一点橘
    this.scene.add(new THREE.HemisphereLight('#fff3dc', '#c9b98a', 1.55))
    const sun = new THREE.DirectionalLight('#ffd9a8', 2.4)
    sun.castShadow = true
    const size = this.lowPower ? 512 : 1024
    sun.shadow.mapSize.set(size, size)
    const s = sun.shadow.camera
    s.left = -20
    s.right = 20
    s.top = 20
    s.bottom = -20
    s.near = 1
    s.far = 60
    sun.shadow.bias = -0.0008
    sun.shadow.normalBias = 0.03
    this.scene.add(sun, sun.target)
    this.sun = sun
  }

  // 每个场所头顶的名牌，点一下就能传送过去
  private zoneTags() {
    for (const z of ZONES) {
      const el = document.createElement('button')
      el.type = 'button'
      el.className = 'hall-zone-tag'
      el.innerHTML = `<span aria-hidden="true">${z.emoji}</span><b>${esc(z.place)}</b><i>${esc(z.short)}</i>`
      el.setAttribute('aria-label', `传送到${z.place}（${z.short}）`)
      el.addEventListener('pointerdown', (e) => e.stopPropagation())
      el.addEventListener('click', (e) => {
        e.stopPropagation()
        this.events.onTeleport(z.id)
      })
      const label = new CSS2DObject(el)
      label.position.set(z.tag.x, z.tag.y, z.tag.z)
      this.scene.add(label)
      this.zoneLabels.push(label)
    }
  }

  // 其他建筑的名牌（不能点）
  private buildingTags() {
    for (const l of this.world.labels) {
      const el = document.createElement('div')
      el.className = 'hall-bldg-tag'
      el.textContent = l.text
      const o = new CSS2DObject(el)
      o.position.set(l.x, l.y, l.z)
      this.scene.add(o)
      this.zoneLabels.push(o)
    }
  }

  private onKey = (e: KeyboardEvent) => {
    if (this.basketball) return
    if (document.querySelector('dialog.classic-guide[open],dialog.campus-map[open]')) return
    if (e.key !== 'e' && e.key !== 'E' && e.key !== 'Enter') return
    if ((e.target as HTMLElement)?.closest?.('input, textarea, button, [role="dialog"]')) return
    if (this.door) {
      e.preventDefault()
      this.useDoor()
    }
  }

  /** 穿过当前门口：进楼或回到校园 */
  private useDoor() {
    const d = this.door
    const a = this.avatars.get(this.me)
    if (!d || !a) return
    this.place(a, d.to.x, d.to.z, d.dir)
    this.events.onDoor()
  }

  private place(a: Avatar, x: number, z: number, dir: number) {
    const spot = freeSpot(x, z, this.world.colliders, this.world.boundsAt(x, z))
    a.char.root.position.set(spot.x, 0, spot.z)
    a.char.root.rotation.y = dir
    this.camTarget.set(spot.x, 0, spot.z)
    this.ring.position.set(spot.x, 0.1, spot.z)
    this.ringT = 0
  }

  // 阳光跟着角色走，但按阴影贴图的像素整格移动，否则影子边缘会一直蠕动
  private placeSun(c: THREE.Vector3) {
    const dir = SUN_DIR
    const size = this.sun.shadow.mapSize.x
    const step = (this.sun.shadow.camera.right - this.sun.shadow.camera.left) / size
    const right = new THREE.Vector3(0, 1, 0).cross(dir).normalize()
    const up = new THREE.Vector3().crossVectors(dir, right).normalize()
    const r = Math.round(c.dot(right) / step) * step
    const u = Math.round(c.dot(up) / step) * step
    const d = c.dot(dir)
    const base = new THREE.Vector3().addScaledVector(right, r).addScaledVector(up, u).addScaledVector(dir, d)
    this.sun.target.position.copy(base)
    this.sun.position.copy(base).addScaledVector(dir, 22)
  }

  private resize() {
    const w = this.host.clientWidth
    const h = this.host.clientHeight
    if (!w || !h) return
    if (this.basketball) {
      this.basketball.resize(this.renderer, w, h, this.lowPower)
      return
    }
    const aspect = w / h
    // 竖屏保持可见高度，横屏保持可见宽度，避免看到太多或太少
    const viewH = aspect < 1 ? VIEW : VIEW * 0.85
    // 低分辨率画布按整数倍放大，每个像素块大小一致
    const scale = Math.max(1, Math.round(h / (viewH * PPU)))
    // 四周各多画 1 个像素，留给亚像素平移，平移时边缘不会露出空白
    const pw = Math.ceil(w / scale) + 2
    const ph = Math.ceil(h / scale) + 2
    this.scale = scale
    this.texel = viewH / (h / scale)
    this.renderer.setSize(pw, ph, false)
    this.labels.setSize(pw * scale, ph * scale)
    for (const el of [this.renderer.domElement, this.labels.domElement] as HTMLElement[]) {
      el.style.width = `${pw * scale}px`
      el.style.height = `${ph * scale}px`
      el.style.left = `${-scale}px`
      el.style.top = `${-scale}px`
    }
    this.pixel.setSize(pw, ph)
    this.camera.left = (-pw * this.texel) / 2
    this.camera.right = (pw * this.texel) / 2
    this.camera.top = (ph * this.texel) / 2
    this.camera.bottom = (-ph * this.texel) / 2
    this.camera.updateProjectionMatrix()
  }

  /** emotes 的 at 为本机时钟，key 为服务端原始时间戳（用来判断是不是同一个表情） */
  setPlayers(list: HallPlayer[], me: string, emotes: { id: string; emote: string; at: number; key?: number }[], meeting = false) {
    this.me = me
    const seen = new Set<string>()
    for (const p of list) {
      seen.add(p.id)
      let a = this.avatars.get(p.id)
      const key = figureKey(p)
      if (a && a.key !== key) {
        const pos = a.char.root.position.clone()
        const rot = a.char.root.rotation.y
        this.remove(p.id)
        a = this.add(p, key)
        a.char.root.position.copy(pos)
        a.char.root.rotation.y = rot
        a.target.copy(pos)
        continue
      }
      if (!a) a = this.add(p, key)
      else if (p.id !== me) {
        const spot = p.online && !meeting ? { x: p.x, z: p.z } : freeSpot(p.x, p.z, this.world.colliders, this.world.boundsAt(p.x, p.z))
        a.target.set(spot.x, 0, spot.z)
        a.player = { ...a.player, ...p }
        this.updateLabel(a)
      } else {
        a.player = { ...a.player, ...p, x: a.char.root.position.x, z: a.char.root.position.z }
        this.updateLabel(a)
      }
    }
    for (const id of [...this.avatars.keys()]) if (!seen.has(id)) this.remove(id)
    const now = Date.now()
    for (const e of emotes) {
      if (e.id === me) continue
      const a = this.avatars.get(e.id)
      const key = e.key ?? e.at
      if (a && key !== a.emoteAt && now - e.at < 3500) {
        a.emoteAt = key
        this.showBubble(a, e.emote)
      }
    }
  }

  private add(p: HallPlayer, key: string) {
    const char = buildCharacter(p.figure)
    // 离线同学的位置是服务端按账号算出来的，可能落在家具上，这里推到最近的空地
    const spot = freeSpot(p.x, p.z, this.world.colliders, this.world.boundsAt(p.x, p.z))
    char.root.position.set(spot.x, 0, spot.z)
    char.root.rotation.y = p.dir
    char.root.traverse((o) => (o.userData.id = p.id))
    this.scene.add(char.root)

    const el = document.createElement('div')
    el.className = 'hall-tag'
    const bubble = document.createElement('div')
    bubble.className = 'hall-bubble'
    const wrap = document.createElement('div')
    wrap.className = 'hall-tag-wrap'
    wrap.append(bubble, el)
    const label = new CSS2DObject(wrap)
    label.position.set(0, 2.05, 0)
    label.center.set(0.5, 1)
    char.root.add(label)
    const a: Avatar = { player: p, char, label, bubble, bubbleUntil: 0, emoteAt: 0, target: new THREE.Vector3(spot.x, 0, spot.z), key, speed: 0 }
    this.avatars.set(p.id, a)
    this.updateLabel(a)
    if (p.id === this.me) this.camTarget.set(spot.x, 0, spot.z)
    return a
  }

  private updateLabel(a: Avatar) {
    const el = a.label.element.querySelector('.hall-tag') as HTMLDivElement
    const p = a.player
    const self = p.id === this.me
    el.dataset.self = self ? 'true' : 'false'
    el.dataset.online = p.online ? 'true' : 'false'
    el.dataset.gray = p.figure ? 'false' : 'true'
    const tag = p.tags[0]
    const html = `<b>${esc(self ? `${p.name}（我）` : p.name)}</b><span>${esc(p.school)}${tag ? ` · ${esc(tag)}` : ''}</span>`
    if (el.innerHTML !== html) el.innerHTML = html
  }

  private remove(id: string) {
    const a = this.avatars.get(id)
    if (!a) return
    a.label.element.remove()
    a.char.root.removeFromParent()
    a.char.dispose()
    this.avatars.delete(id)
  }

  private showBubble(a: Avatar, emote: string) {
    a.bubble.textContent = emojiOf(emote)
    a.bubble.classList.remove('show')
    void a.bubble.offsetWidth
    a.bubble.classList.add('show')
    a.bubbleUntil = Date.now() + 2600
  }

  emote(emote: string) {
    const a = this.avatars.get(this.me)
    if (a) this.showBubble(a, emote)
  }

  /** 全屏界面（比如五子棋擂台）盖住大厅时暂停渲染，省电也让手机不卡 */
  setPaused(v: boolean) {
    this.paused = v
    this.labels.domElement.style.visibility = v ? 'hidden' : ''
    if (v) this.input.set(0, 0)
  }

  showBasketball(frame: FrameDriver) {
    this.hideBasketball()
    this.basketball = new BasketballScene(this.avatars.get(this.me)?.player.figure ?? null, frame)
    this.renderer.shadowMap.enabled = false
    this.labels.domElement.style.visibility = 'hidden'
    Object.assign(this.renderer.domElement.style, {
      transform: '', left: '0', top: '0', width: '100%', height: '100%', imageRendering: 'auto',
    })
    this.input.set(0, 0)
    this.resize()
  }

  hideBasketball() {
    if (!this.basketball) return
    this.basketball.dispose()
    this.basketball = null
    this.input.set(0, 0)
    this.renderer.shadowMap.enabled = true
    this.renderer.domElement.style.imageRendering = ''
    this.labels.domElement.style.visibility = this.paused ? 'hidden' : ''
    this.resize()
  }

  /** 摇杆输入，x 右、y 下，长度 0–1 */
  setInput(x: number, y: number) {
    this.input.set(x, y)
  }

  /** 传送到某个场所的入口 */
  teleport(id: ZoneId) {
    const a = this.avatars.get(this.me)
    if (!a) return
    const s = spawnOf(id)
    this.place(a, s.x, s.z, Math.PI * 0.25)
  }

  /** 校园导览可以直达有实景对应的室内布景。 */
  teleportToRoom(id: RoomId) {
    const avatar = this.avatars.get(this.me)
    if (!avatar) return
    const point = inside(id)
    this.place(avatar, point.x, point.z, Math.PI * 0.25)
  }

  /** 屏幕坐标点选角色，返回角色 id */
  pick(clientX: number, clientY: number): string | null {
    const r = this.renderer.domElement.getBoundingClientRect()
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1)
    this.raycaster.setFromCamera(ndc, this.camera)
    const roots = [...this.avatars.values()].map((a) => a.char.root)
    const hit = this.raycaster.intersectObjects(roots, true).find((h) => !h.object.userData.outline)
    if (hit) return (hit.object.userData.id as string) ?? null
    // 点击没打中模型时，退而求其次找屏幕上离点击最近的人
    let best: string | null = null
    let bestD = 34
    const v = new THREE.Vector3()
    for (const a of this.avatars.values()) {
      v.copy(a.char.root.position).setY(0.9).project(this.camera)
      const sx = ((v.x + 1) / 2) * r.width + r.left
      const sy = ((1 - v.y) / 2) * r.height + r.top
      const d = Math.hypot(sx - clientX, sy - clientY)
      if (d < bestD) {
        bestD = d
        best = a.player.id
      }
    }
    return best
  }

  /** 走到石墩旁时，点屏幕上的石墩也算点击了智能体入口 */
  pickAgent(clientX: number, clientY: number): boolean {
    if (!this.nearAgent) return false
    const r = this.renderer.domElement.getBoundingClientRect()
    const v = new THREE.Vector3(AGENT_STONE.x, 0.3, AGENT_STONE.z).project(this.camera)
    const sx = ((v.x + 1) / 2) * r.width + r.left
    const sy = ((1 - v.y) / 2) * r.height + r.top
    return Math.hypot(sx - clientX, sy - clientY) < 48
  }

  myPose() {
    const a = this.avatars.get(this.me)
    if (!a) return null
    return { x: a.char.root.position.x, z: a.char.root.position.z, dir: a.char.root.rotation.y }
  }

  /** Reuse the hall clock and local pose. No additional polling or WebGL context. */
  watchMap(draw: (x: number, z: number, dir: number) => void) {
    let lastX = NaN, lastZ = NaN, lastDir = NaN, next = 0
    this.drawMap = (x, z, dir) => {
      if (x === lastX && z === lastZ && dir === lastDir) return
      const now = performance.now()
      if (now < next) return
      next = now + 50
      lastX = x
      lastZ = z
      lastDir = dir
      draw(x, z, dir)
    }
    return () => { this.drawMap = undefined }
  }

  focus(id: string) {
    const a = this.avatars.get(id)
    const me = this.avatars.get(this.me)
    if (a && me && id !== this.me) {
      const dx = a.char.root.position.x - me.char.root.position.x
      const dz = a.char.root.position.z - me.char.root.position.z
      me.char.root.rotation.y = Math.atan2(dx, dz)
    }
  }

  private loop = () => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.loop)
    this.clock.update()
    if (this.paused) return
    const delta = this.clock.getDelta()
    const t = this.clock.getElapsed()
    if (this.basketball) {
      this.basketball.render(this.renderer, delta, t)
      return
    }
    const dt = Math.min(delta, 0.05)

    const me = this.avatars.get(this.me)
    if (me) {
      const mag = Math.min(1, this.input.length())
      if (mag > 0.08) {
        // 等距视角：屏幕右 = 世界 (+x,-z)，屏幕下 = 世界 (+x,+z)
        const sx = this.input.x
        const sy = this.input.y
        const wx = (sx + sy) / Math.SQRT2
        const wz = (sy - sx) / Math.SQRT2
        const len = Math.hypot(wx, wz) || 1
        const p = me.char.root.position
        const next = { x: p.x + (wx / len) * SPEED * mag * dt, z: p.z + (wz / len) * SPEED * mag * dt }
        resolveCollisions(next, RADIUS, this.world.colliders, this.world.boundsAt(p.x, p.z))
        p.x = next.x
        p.z = next.z
        const want = Math.atan2(wx, wz)
        me.char.root.rotation.y = lerpAngle(me.char.root.rotation.y, want, Math.min(1, dt * 14))
        me.speed = THREE.MathUtils.lerp(me.speed, mag, Math.min(1, dt * 10))
      } else me.speed = THREE.MathUtils.lerp(me.speed, 0, Math.min(1, dt * 8))
      this.camTarget.lerp(me.char.root.position, Math.min(1, dt * 4))
      const mp = me.char.root.position
      this.drawMap?.(mp.x, mp.z, me.char.root.rotation.y)
      // 最近的门口
      let door: Door | null = null
      let best = 2.1
      for (const d of this.world.doors) {
        const dd = Math.hypot(d.x - mp.x, d.z - mp.z)
        if (dd < best) {
          best = dd
          door = d
        }
      }
      if (door !== this.door) {
        this.door = door
        this.doorTag.visible = !!door
        if (door) {
          this.doorTag.position.set(door.x, 2.4, door.z)
          this.doorTag.element.innerHTML = `<span aria-hidden="true">🚪</span>${esc(door.label)}`
          this.doorTag.element.setAttribute('aria-label', door.label)
        }
      }
      const nearAgent = Math.hypot(mp.x - AGENT_STONE.x, mp.z - AGENT_STONE.z) < AGENT_STONE.near
      if (nearAgent !== this.nearAgent) {
        this.nearAgent = nearAgent
        this.agentTag.visible = nearAgent
      }
      const indoor = mp.x > OUTDOOR.maxX + 10
      if (indoor !== this.indoor) {
        this.indoor = indoor
        ;(this.scene.background as THREE.Color).set(indoor ? '#4a3a3c' : '#f6dcb8')
      }
      const z = zoneAt(mp.x, mp.z)?.id ?? null
      if (z !== this.zone) {
        this.zone = z
        this.events.onZone(z)
        for (const l of this.zoneLabels) l.element.classList.remove('here')
        const i = ZONES.findIndex((x) => x.id === z)
        if (i >= 0) this.zoneLabels[i].element.classList.add('here')
      }
    }

    let near: string | null = null
    let nearD = 1.9
    for (const a of this.avatars.values()) {
      if (a.player.id !== this.me) {
        const p = a.char.root.position
        const d = p.distanceTo(a.target)
        if (d > 6) p.copy(a.target)
        else if (d > 0.01) {
          const step = Math.min(d, Math.max(SPEED * 1.1, d * 3) * dt)
          const dx = a.target.x - p.x
          const dz = a.target.z - p.z
          p.x += (dx / d) * step
          p.z += (dz / d) * step
          a.char.root.rotation.y = lerpAngle(a.char.root.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 10))
        } else a.char.root.rotation.y = lerpAngle(a.char.root.rotation.y, a.player.dir, Math.min(1, dt * 3))
        a.speed = THREE.MathUtils.lerp(a.speed, d > 0.05 ? 1 : 0, Math.min(1, dt * 8))
        if (me) {
          const md = p.distanceTo(me.char.root.position)
          if (md < nearD) {
            nearD = md
            near = a.player.id
          }
        }
      }
      a.char.animate(t + a.player.id.length, a.speed)
      if (a.bubbleUntil && Date.now() > a.bubbleUntil) {
        a.bubble.classList.remove('show')
        a.bubbleUntil = 0
      }
      a.label.element.dataset.near = a.player.id === near ? 'true' : 'false'
    }
    if (near !== this.nearby) {
      this.nearby = near
      this.events.onNearby(near)
    }

    if (this.ringT < 1) {
      this.ringT = Math.min(1, this.ringT + dt * 1.4)
      const m = this.ring.material as THREE.MeshBasicMaterial
      m.opacity = (1 - this.ringT) * 0.9
      this.ring.scale.setScalar(1 + this.ringT * 2.5)
    }

    // 等距相机：从右前上方看向角色；阳光与阴影范围跟着角色走
    const c = this.camTarget
    this.camera.position.set(c.x + 20, c.y + 19, c.z + 20)
    this.camera.lookAt(c.x, c.y + 0.6, c.z)
    this.camera.updateMatrixWorld()
    this.labelCam.copy(this.camera)
    // 相机对齐到像素网格，移动时画面整格平移，不会闪烁
    this.camera.updateMatrixWorld()
    const e = this.camera.matrixWorld.elements
    const right = new THREE.Vector3(e[0], e[1], e[2])
    const up = new THREE.Vector3(e[4], e[5], e[6])
    const pos = this.camera.position
    const dr = pos.dot(right)
    const du = pos.dot(up)
    const er = dr - Math.round(dr / this.texel) * this.texel
    const eu = du - Math.round(du / this.texel) * this.texel
    pos.addScaledVector(right, -er)
    pos.addScaledVector(up, -eu)
    this.camera.updateMatrixWorld()
    // 吸附掉的不足 1 像素的部分，用整张画布的平滑平移补回来：像素不闪，镜头也不会一格一格地跳
    const shift = `translate3d(${(-er / this.texel) * this.scale}px, ${(eu / this.texel) * this.scale}px, 0)`
    this.renderer.domElement.style.transform = shift
    this.placeSun(c)
    this.world.update(t, dt, me?.char.root.position.x ?? 0, me?.char.root.position.z ?? 0)
    this.pixel.render(this.renderer, this.scene, this.camera)
    this.labels.render(this.scene, this.labelCam)
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.basketball?.dispose()
    this.ro.disconnect()
    window.removeEventListener('keydown', this.onKey)
    this.doorTag.element.remove()
    this.agentTag.element.remove()
    for (const id of [...this.avatars.keys()]) this.remove(id)
    for (const l of this.zoneLabels) l.element.remove()
    this.world.dispose()
    this.ring.geometry.dispose()
    ;(this.ring.material as THREE.Material).dispose()
    this.pixel.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
    this.labels.domElement.remove()
  }
}

function lerpAngle(a: number, b: number, t: number) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI
  if (d < -Math.PI) d += Math.PI * 2
  return a + d * t
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}
