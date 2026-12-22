import * as THREE from 'three'
import {
  BLOCK_SECONDS, HOOP, INTERCEPT_SECONDS, finishTempo, finishHand, finishReach, finishRelease, finishTravel,
  shotCenter, timingWindow, type Court, type PlayStyle,
} from '@/lib/basketball'
import type { CourtSound } from './basketball-sound'
import type { Figure } from '@/lib/figure'
import { CourtEffects } from './basketball-effects'
import { buildArena } from './basketball-arena'
import { buildHoop } from './basketball-hoop'
import { buildAthlete } from './basketball-player'
import { canvasTexture } from './kit'

export type CourtFrame = {
  court: Court; confirmed?: Court; side: 0 | 1; opponent?: Figure | null; preview: boolean; paused?: boolean; previewStyle?: PlayStyle; sound: CourtSound
}
export type FrameDriver = (dt: number, yaw: number) => CourtFrame
type Athlete = ReturnType<typeof buildAthlete>
const { clamp, lerp, smoothstep } = THREE.MathUtils

function backdrop() {
  return canvasTexture(512, 512, c => {
    const light = c.createRadialGradient(256, 256, 0, 256, 256, 252)
    light.addColorStop(0, '#338899')
    light.addColorStop(0.46, '#195067')
    light.addColorStop(1, '#061725')
    c.fillStyle = light
    c.fillRect(0, 0, 512, 512)
    c.translate(256, 256)
    c.rotate(0.45)
    c.strokeStyle = '#bbf9ff22'
    c.lineWidth = 1
    for (const r of [110, 116, 174]) {
      c.beginPath()
      c.arc(0, 0, r, 0, Math.PI * 2)
      c.stroke()
    }
    c.fillStyle = '#bdeaff18'
    for (const x of [-112, 99]) {
      for (let i = 0; i < 3; i++) c.fillRect(x + i * 5, -111, 2, 222)
    }
  })
}

// 一次绘制的放射细线，只有实际夺到球的瞬间才亮起。
function impactFlash() {
  const vertices = []
  for (let i = 0; i < 14; i++) {
    const a = i * Math.PI / 7
    const length = i % 2 ? 0.63 : 0.93
    for (const [r, offset] of [[0.24, -0.087], [length, 0], [0.24, 0.087]]) {
      vertices.push(r * Math.cos(a + offset), r * Math.sin(a + offset), 0)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  const flash = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, depthTest: false,
  }))
  flash.visible = false
  return flash
}

function shadows() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const c = canvas.getContext('2d')!
  const g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
  g.addColorStop(0, '#0b1425bc')
  g.addColorStop(0.5, '#0b142577')
  g.addColorStop(1, '#0b142500')
  c.fillStyle = g
  c.fillRect(0, 0, 96, 96)
  const map = new THREE.CanvasTexture(canvas)
  const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  const spots = [new THREE.Mesh(geometry, material), new THREE.Mesh(geometry, material), new THREE.Mesh(geometry, material.clone())]
  return { spots, dispose() {
    map.dispose()
    geometry.dispose()
    material.dispose()
    spots[2].material.dispose()
  } }
}

export class BasketballScene {
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(52, 1, 0.12, 64)
  private primary?: Athlete
  private rival?: Athlete
  private studio?: THREE.Texture
  private sky = new THREE.Color('#a5daf4')
  private flash = impactFlash()
  private stealFrom = new THREE.Vector3()
  private stealSeq = 0
  private arena = buildArena()
  private hoop = buildHoop()
  private shadow = shadows()
  private markers = [this.marker('#5bffcf'), this.marker('#ff6941')]
  private yaw = 0
  private range = 12
  private slope = 0.5
  private lastHeight = 0
  private falling = false
  private netAge = 2
  private madeAttempt = -1
  private effects = new CourtEffects()
  private gameTime = 0
  private lastBounce = new THREE.Vector3()
  private preview: boolean | null = null
  private reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  private ratio = 1
  private width = 0
  private height = 0
  private elapsed = 0
  private frames = 0
  private maxRatio = 1

  constructor(_figure: Figure | null, private frame: FrameDriver) {
    const sun = new THREE.DirectionalLight('#fff2db', 1.85)
    sun.position.set(-4, 8, 4)
    this.scene.background = this.sky
    this.scene.add(new THREE.HemisphereLight('#fff9ee', '#c1dcf0', 1.8), sun,
      this.arena.root, this.hoop.root, this.hoop.ball, this.flash, this.effects.mesh, ...this.shadow.spots, ...this.markers)
  }

  private player(current: Athlete | undefined, style: PlayStyle, alternate: boolean) {
    if (current?.style === style && current.alternate === alternate) return current
    current?.dispose()
    const athlete = buildAthlete(style, alternate)
    this.scene.add(athlete.root)
    return athlete
  }

  private portrait(athlete: Athlete, time: number) {
    const { camera, width, height } = this
    const landscape = width > height && height <= 540
    const center = landscape ? width / 4 : width / 2
    const panel = landscape ? 0 : height <= 720 ? 312 : 342
    const available = Math.max(152, height - panel - 64)
    const size = Math.min(available, center * 2.16)
    const y = 64 + (available - size) * 0.24 + size / 2
    this.arena.root.visible = this.hoop.root.visible = this.flash.visible = false
    for (const marker of this.markers) marker.visible = false
    for (const shadow of this.shadow.spots) shadow.visible = false
    if (this.rival) this.rival.root.visible = false
    const bg = this.studio ??= backdrop()
    this.scene.background = bg
    bg.repeat.set(width / size / 1.7, height / size / 1.7)
    bg.offset.set(0.5 - center / size / 1.7, 0.5 - (height - y) / size / 1.7)
    // 只移动相机的主点，竖屏卡片上方和横屏左半侧均不会挤压比例。
    const distance = 2.58
    const headroom = athlete.style === 'young' ? 0.077 : 0
    camera.position.set(-0.043, 1.303 * athlete.height + headroom, distance)
    camera.rotation.set(0, 0, 0)
    const half = 0.704 + (athlete.height - 1) * 0.17
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half * height / (distance * size)))
    camera.setViewOffset(width, height, width / 2 - center, height / 2 - y, width, height)
    athlete.root.visible = true
    athlete.root.position.set(0, 0, 0)
    athlete.root.rotation.set(0, 0, 0)
    athlete.portrait(this.reduced ? 0 : time)
    this.hoop.ball.visible = true
    this.hoop.ball.position.copy(athlete.ballAnchor)
    this.hoop.ball.rotation.set(-0.61, 0.21, 0.49)
  }

  private marker(color: string) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.435, 0.47, 48),
      new THREE.MeshBasicMaterial({ color }))
    mesh.rotation.x = -Math.PI / 2
    return mesh
  }

  resize(renderer: THREE.WebGLRenderer, width: number, height: number, lowPower: boolean) {
    this.width = width
    this.height = height
    this.camera.aspect = width / height
    const budget = lowPower ? 535000 : 1150000
    this.maxRatio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(budget / (width * height)))
    this.ratio = this.maxRatio
    this.applySize(renderer)
  }

  private applySize(renderer: THREE.WebGLRenderer) {
    renderer.setSize(Math.round(this.width * this.ratio), Math.round(this.height * this.ratio), false)
    this.elapsed = this.frames = 0
  }

  // Keep the rim on the upper third, rotate around it as the shooter moves along the arc.
  private follow(c: Court, dt: number, preview: boolean, snap: boolean) {
    const camera = this.camera
    const p = c.players[c.turn]
    const q = c.players[1 - c.turn]
    const multi = c.mode === 'duel'
    const dx = multi ? (p.x + q.x) / 2 : p.x
    const dz = (multi ? (p.z + q.z) / 2 : p.z) - HOOP.z
    const age = (c.ball?.age ?? 0) * (c.ball?.finish ? finishTempo(p) : 1)
    const finish = c.ball?.finish
    const slam = !!c.ball?.dunk
    const clutch = finish === 'clutch' || finish === 'reverse'
    // 从出手侧看清换手的弧线。双人时保留防守人，降低跟镜幅度。
    const cutaway = finish && !this.reduced
      ? smoothstep(age, 0.025, finishRelease(finish) * 0.81) * (1 - smoothstep(age, 0.91, 1.77)) : 0
    const hand = finish ? finishHand(finish, p) : p.hand
    const bearing = Math.atan2(dx, dz)
    const swing = clutch ? 0.86 : slam ? 0.52 : 0.61
    const arc = Math.abs(Math.atan2(p.x, p.z - HOOP.z) - hand * swing) > 1.22 ? hand : -hand
    const pan = p.style === 'kobe' ? (bearing > 0.62 ? -0.445 : 0.445) : p.jumper === 'fade' ? 0.275 : 0.13
    const shotPan = !this.reduced && p.jumper && !multi
      ? smoothstep(age, 0, 0.37) * (1 - smoothstep(age, 0.57, 1.31)) * pan : 0
    const desired = preview ? -0.28 : clamp(bearing + arc * swing * cutaway * (multi ? 0.72 : 1) + shotPan, -1.12, 1.12)
    const follow = snap ? 1 : 1 - Math.exp(-dt * 8.5)
    this.yaw = lerp(this.yaw, desired, follow)
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw)
    const depth = (a: typeof p) => sin * a.x + cos * (a.z - HOOP.z)
    const radius = multi ? Math.max(depth(p), depth(q)) : depth(p)
    const wide = camera.aspect > 1.2
    const eye = preview ? 4.32 : 4.65 - cutaway * (clutch ? 0.83 : 0.48)
    this.range = lerp(this.range, preview ? 8.25 : radius + 6.1, follow)
    const rimAngle = Math.atan2(eye - HOOP.y, this.range)
    const feetAngle = Math.atan2(eye, Math.max(3.4, this.range - radius))
    const half = Math.tan((feetAngle - rimAngle) / 2) / (wide ? 0.49 : 0.393)
    // 后仰拉开距离后镜头横移，避免竖屏远投时人物从画面边缘被裁掉。
    const fadeShot = p.style === 'kobe' && !multi && p.jumper === 'fade' && !this.reduced
    let track = fadeShot ? (p.x * cos - (p.z - HOOP.z) * sin) * 0.51 *
      smoothstep(age, 0, 0.22) * (1 - smoothstep(age, 0.91, 1.31)) : 0
    const required = (a: typeof p) => (Math.abs(a.x * cos - (a.z - HOOP.z) * sin - track) + 0.63) /
      (Math.max(3, this.range - depth(a)) * camera.aspect * 0.94)
    const span = multi ? Math.max(required(p), required(q)) : required(p)
    const target = preview ? (wide ? 0.4 : 0.49) : Math.max(span, half, 0.32)
    this.slope = lerp(this.slope, target, target > this.slope ? Math.min(1, follow * 2) : follow)
    const zoom = finish ? cutaway * (multi ? 0.36 : 0.69) : !this.reduced && c.result !== 'blocked' ?
      smoothstep(age, 0.48, 1.04) * (1 - smoothstep(age, 1.27, 1.88)) : 0
    const slope = this.slope * (1 - (fadeShot ? 0.16 : 0.36) * zoom)
    const anchor = (preview ? 0.31 : wide ? 0.36 : 0.335) + zoom * (fadeShot ? 0.025 : 0.095)
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(slope))
    const impact = this.netAge
    const kick = slam && c.ball?.made ? cutaway * 0.054 * Math.sin(impact * 45) * Math.exp(-impact * 16) : 0
    // 竖屏侧拍时把构图中心放在篮圈和躯干之间，给伸出的手臂与摆腿留出空间。
    if (finish && cutaway) {
      const distance = Math.hypot(p.x - HOOP.x, p.z - HOOP.z)
      const displacement = finishTravel(finish, distance) * finishReach(finish, age)
      const x = p.x + Math.sin(p.dir) * displacement
      const z = p.z - HOOP.z + Math.cos(p.dir) * displacement
      track = (x * cos - z * sin) * cutaway * (multi ? 0.25 : 0.43)
    }
    camera.position.set(sin * this.range + cos * track, eye + kick, HOOP.z + cos * this.range - sin * track)
    camera.rotation.set(-rimAngle - Math.atan((1 - 2 * anchor) * slope), this.yaw, 0, 'YXZ')
    camera.updateProjectionMatrix()
  }

  render(renderer: THREE.WebGLRenderer, delta: number, time: number) {
    const elapsed = Math.min(0.12, delta)
    const { court, confirmed = court, side, preview, previewStyle, sound, paused } = this.frame(elapsed, this.yaw)
    const dt = paused ? 0 : elapsed
    this.gameTime += dt
    if (preview && previewStyle) {
      this.effects.reset()
      this.preview = null
      this.primary = this.player(this.primary, previewStyle, false)
      this.portrait(this.primary, time)
      renderer.render(this.scene, this.camera)
      return
    }
    if (this.camera.view?.enabled) {
      this.camera.clearViewOffset()
      this.scene.background = this.sky
      this.arena.root.visible = this.hoop.root.visible = true
    }
    if (!preview) {
      const mine = court.players[side].style, theirs = court.players[1 - side].style
      const duel = court.mode === 'duel'
      // 镜像对局固定第二席穿客场色，双方看到的球衣一致。
      this.primary = this.player(this.primary, mine, duel && mine === theirs && side === 1)
      if (duel) this.rival = this.player(this.rival, theirs, mine === theirs && side === 0)
      else if (this.rival) {
        this.rival.dispose()
        this.rival = undefined
      }
    }
    const snap = this.preview !== preview
    this.preview = preview
    const flight = court.ball
    if (snap) {
      this.effects.reset()
      this.madeAttempt = -1
      this.netAge = 2
      this.falling = false
    }
    const made = !!flight && !!confirmed.ball?.made && confirmed.attempts === court.attempts
    if (made && this.madeAttempt !== court.attempts) {
      this.madeAttempt = court.attempts
      this.netAge = 0
    }
    this.netAge += dt
    this.follow(court, dt, preview, snap)
    const groundHeight = this.lastHeight
    const { ball, rim } = this.hoop
    const event = court.interception
    const left = court.players[court.turn].interceptLeft
    const theft = !preview && event && !flight && left > 0
    const progress = theft ? 1 - left / (court.players[court.turn].stealDuration ?? INTERCEPT_SECONDS) : 1
    if (theft && this.stealSeq !== event.seq) {
      this.stealFrom.copy(ball.position)
      const [a, b] = court.players
      this.flash.position.set((a.x + b.x) / 2, event.kind === 'elbow' ? 1.21 : 0.81, (a.z + b.z) / 2)
      this.flash.material.color.set(event.kind === 'elbow' ? '#ffcd56' : '#53fff2')
    }
    this.stealSeq = event?.seq ?? 0
    this.flash.visible = !!theft && !this.reduced && progress > 0.1
    if (this.flash.visible) {
      this.flash.quaternion.copy(this.camera.quaternion)
      this.flash.scale.setScalar(0.175 + 0.86 * smoothstep(progress, 0.1, 0.95))
      this.flash.material.opacity = 1 - smoothstep(progress, 0.34, 1)
    }
    for (const i of [0, 1] as const) {
      const home = i === side
      const athlete = home ? this.primary : this.rival
      const marker = this.markers[home ? 0 : 1], shadow = this.shadow.spots[i]
      shadow.visible = !!athlete && !preview
      marker.visible = !!athlete && !preview
      if (!athlete) continue
      const pose = court.players[i], root = athlete.root
      root.visible = !preview
      if (preview) continue
      const finishing = flight?.finish && i === court.turn
      const alpha = snap || finishing ? 1 : 1 - Math.exp(-dt * (home ? 36 : 22))
      const dx = pose.x - root.position.x, dz = pose.z - root.position.z
      root.position.x += dx * alpha
      root.position.z += dz * alpha
      let direction = pose.dir
      if (theft && i === court.turn) {
        const other = court.players[1 - i]
        const face = Math.atan2(other.x - pose.x, other.z - pose.z)
        direction += Math.atan2(Math.sin(face - direction), Math.cos(face - direction)) *
          (1 - smoothstep(progress, 0.28, 0.93))
      }
      const angle = direction - root.rotation.y
      root.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * alpha
      const velocity = Math.max(0.001, Math.hypot(dx, dz))
      const cos = Math.cos(pose.dir), sin = Math.sin(pose.dir)
      const block = Math.sin(Math.PI * pose.blockLeft / BLOCK_SECONDS) * (pose.style === 'guard' ? 1.16 : 1)
      // 科比的绿区逐回合变化。按空位时最早的绿区收好球，防守人离开也不会让球突然跳到额前。
      const gatherBy = pose.charging && pose.style === 'kobe' ? shotCenter(court, i) - timingWindow(court, i, true) : undefined
      athlete.animate(this.gameTime, dt, { pose, ball: flight, blocked: court.result === 'blocked',
        moving: pose.moving, offense: court.turn === i, gatherBy,
        recoil: i !== court.turn && theft ? Math.sin(progress * Math.PI) : 0,
        flight: flight?.age ?? null, charging: pose.charging, block,
        strafe: (dx * cos - dz * sin) / velocity, forward: (dx * sin + dz * cos) / velocity })
      shadow.position.copy(athlete.offset).applyQuaternion(root.quaternion).add(root.position)
      shadow.position.y = 0.009
      shadow.scale.set(1.34 + block * 0.20, 1, 0.78 + block * 0.18)
      marker.position.copy(shadow.position)
      marker.position.y = 0.015
      if (i === court.turn && !flight) ball.position.copy(athlete.ballAnchor).applyQuaternion(root.quaternion).add(root.position)
    }
    ball.visible = this.shadow.spots[2].visible = !preview
    if (flight) {
      ball.position.set(flight.x, flight.y, flight.z)
      // 拍地途中起步时先从上一帧的真实球位收球，离手前已与判定轨迹对齐。
      if (flight.finish && flight.age < 0.09 && this.lastBounce.distanceToSquared(ball.position) < 1.3) {
        ball.position.lerp(this.lastBounce, 1 - smoothstep(flight.age, 0, 0.09))
      }
    } else if (!preview) {
      if (theft && !snap) ball.position.lerp(this.stealFrom, 1 - smoothstep(progress, 0, 0.34))
      this.lastBounce.copy(ball.position)
    }
    const height = ball.position.y
    if (!preview && !court.finished && groundHeight < 0.43 && this.falling && height > groundHeight) sound.play('bounce')
    this.falling = height < groundHeight
    this.lastHeight = height
    const carrying = flight?.finish && flight.age * finishTempo(court.players[court.turn]) < finishRelease(flight.finish) && court.result !== 'blocked'
    ball.rotation.x += dt * (carrying ? 0.7 : flight ? flight.dunk ? -4 : 10 : -3)
    const ground = this.shadow.spots[2]
    ground.position.set(ball.position.x, 0.02, ball.position.z)
    ground.scale.setScalar(0.50 + ball.position.y * 0.13)
    ground.material.opacity = 1 / (1 + ball.position.y * 0.75)
    if (!preview && !this.reduced && !paused) this.effects.update(court, ball.position, this.camera, dt, made)
    const pull = Math.sin(this.netAge * 23) * Math.exp(-this.netAge * 6)
    const force = flight?.dunk ? 1.45 : 1
    const strain = flight?.dunk && made && !this.reduced
      ? (flight.finish === 'power' ? 0.104 : 0.073) : 0
    const recoil = Math.max(0, this.netAge - 0.23)
    rim.rotation.x = strain * smoothstep(this.netAge, 0, 0.06) * Math.cos(recoil * 36) * Math.exp(-recoil * 14)
    this.hoop.animateNet(rim.rotation.x, pull, force)
    // setSize 会清空 WebGL 画布。先调分辨率，再绘制本帧，避免低帧率时偶发闪屏。
    this.elapsed += elapsed
    if (++this.frames > 20 && this.elapsed >= 1.8) {
      const frame = this.elapsed / this.frames
      const scale = frame > 0.031 ? 0.82 : frame < 0.018 ? 1.08 : 1
      const ratio = clamp(this.ratio * scale, Math.min(this.maxRatio, 0.85), this.maxRatio)
      if (ratio !== this.ratio) {
        this.ratio = ratio
        this.applySize(renderer)
      }
      this.elapsed = this.frames = 0
    }
    renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.primary?.dispose()
    this.rival?.dispose()
    this.studio?.dispose()
    this.flash.geometry.dispose()
    this.flash.material.dispose()
    this.effects.dispose()
    this.shadow.dispose()
    this.hoop.dispose()
    this.arena.dispose()
    for (const marker of this.markers) {
      marker.geometry.dispose()
      marker.material.dispose()
    }
    this.scene.clear()
  }
}
