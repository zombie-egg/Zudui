import * as THREE from 'three'
import { BLOCK_SECONDS, HOOP, type Court } from '@/lib/basketball'
import type { CourtSound } from './basketball-sound'
import type { Figure } from '@/lib/figure'
import { buildArena } from './basketball-arena'
import { buildHoop } from './basketball-hoop'
import { buildAthlete } from './basketball-player'

export type CourtFrame = { court: Court; side: 0 | 1; opponent?: Figure | null; preview: boolean; sound: CourtSound }
export type FrameDriver = (dt: number, yaw: number) => CourtFrame
const { clamp, lerp, smoothstep } = THREE.MathUtils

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
  private primary: ReturnType<typeof buildAthlete>
  private rival: ReturnType<typeof buildAthlete> | null = null
  private rivalKey?: string
  private lastFigure?: Figure | null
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
  private wasMade = false
  private preview: boolean | null = null
  private reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  private ratio = 1
  private width = 0
  private height = 0
  private elapsed = 0
  private frames = 0
  private maxRatio = 1

  constructor(figure: Figure | null, private frame: FrameDriver) {
    this.primary = buildAthlete(figure, true)
    const sun = new THREE.DirectionalLight('#fff2db', 1.85)
    sun.position.set(-4, 8, 4)
    this.scene.background = new THREE.Color('#a5daf4')
    this.scene.add(new THREE.HemisphereLight('#fff9ee', '#c1dcf0', 1.8), sun,
      this.arena.root, this.hoop.root, this.primary.root, ...this.shadow.spots, ...this.markers)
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
    const age = c.ball?.age ?? 0
    const slam = !!c.ball?.dunk && c.result !== 'blocked'
    const cutaway = slam && !this.reduced
      ? smoothstep(age, 0.06, 0.46) * (1 - smoothstep(age, 0.88, 1.78)) : 0
    // A slight shift towards the ball hand keeps the rim visible over the shooting shoulder.
    const desired = preview ? -0.28 : clamp(Math.atan2(dx, dz) - p.hand * 0.43 * cutaway, -1.1, 1.1)
    const follow = snap ? 1 : 1 - Math.exp(-dt * 8.5)
    this.yaw = lerp(this.yaw, desired, follow)
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw)
    const depth = (a: typeof p) => sin * a.x + cos * (a.z - HOOP.z)
    const radius = multi ? Math.max(depth(p), depth(q)) : depth(p)
    const wide = camera.aspect > 1.2
    const eye = preview ? 4.32 : 4.65
    this.range = lerp(this.range, preview ? 8.25 : radius + 6.1, follow)
    const rimAngle = Math.atan2(eye - HOOP.y, this.range)
    const feetAngle = Math.atan2(eye, Math.max(3.4, this.range - radius))
    const half = Math.tan((feetAngle - rimAngle) / 2) / (wide ? 0.49 : 0.393)
    const required = (a: typeof p) => (Math.abs(a.x * cos - (a.z - HOOP.z) * sin) + 0.63) /
      (Math.max(3, this.range - depth(a)) * camera.aspect * 0.94)
    const span = multi ? Math.max(required(p), required(q)) : required(p)
    const target = preview ? (wide ? 0.4 : 0.49) : Math.max(span, half, 0.32)
    this.slope = lerp(this.slope, target, target > this.slope ? Math.min(1, follow * 2) : follow)
    const zoom = slam ? cutaway * 0.72 : !this.reduced && c.result !== 'blocked' ?
      smoothstep(age, 0.48, 1.04) * (1 - smoothstep(age, 1.27, 1.88)) : 0
    const slope = this.slope * (1 - 0.36 * zoom)
    const anchor = (preview ? 0.31 : wide ? 0.36 : 0.335) + zoom * 0.095
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(slope))
    const impact = Math.max(0, age - 0.532)
    const kick = cutaway * 0.054 * Math.sin(impact * 45) * Math.exp(-impact * 16)
    camera.position.set(sin * this.range, eye + kick, HOOP.z + cos * this.range)
    camera.rotation.set(-rimAngle - Math.atan((1 - 2 * anchor) * slope), this.yaw, 0, 'YXZ')
    camera.updateProjectionMatrix()
  }

  render(renderer: THREE.WebGLRenderer, delta: number, time: number) {
    const dt = Math.min(0.12, delta)
    const { court, side, opponent, preview, sound } = this.frame(dt, this.yaw)
    if (opponent !== this.lastFigure) {
      this.lastFigure = opponent
      const key = JSON.stringify(opponent)
      if (key !== this.rivalKey) {
        this.rival?.dispose()
        this.rival = opponent === undefined ? null : buildAthlete(opponent, false)
        this.rivalKey = key
        if (this.rival) this.scene.add(this.rival.root)
      }
    }
    const snap = this.preview !== preview
    this.preview = preview
    this.follow(court, dt, preview, snap)
    const flight = court.ball
    const groundHeight = this.lastHeight
    const { ball, net } = this.hoop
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
      const dunking = flight?.dunk && i === court.turn
      const alpha = snap || dunking ? 1 : 1 - Math.exp(-dt * (home ? 36 : 22))
      const dx = pose.x - root.position.x, dz = pose.z - root.position.z
      root.position.x += dx * alpha
      root.position.z += dz * alpha
      const angle = pose.dir - root.rotation.y
      root.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * alpha
      const velocity = Math.max(0.001, Math.hypot(dx, dz))
      const cos = Math.cos(pose.dir), sin = Math.sin(pose.dir)
      const block = Math.sin(Math.PI * pose.blockLeft / BLOCK_SECONDS) * (pose.style === 'guard' ? 1.16 : 1)
      athlete.animate(time, dt, { pose, ball: flight, blocked: court.result === 'blocked',
        moving: pose.moving, offense: court.turn === i,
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
    if (flight) ball.position.set(flight.x, flight.y, flight.z)
    const height = ball.position.y
    if (!preview && !court.finished && groundHeight < 0.43 && this.falling && height > groundHeight) sound.play('bounce')
    this.falling = height < groundHeight
    this.lastHeight = height
    ball.rotation.x += dt * (flight ? 10 : -3)
    const ground = this.shadow.spots[2]
    ground.position.set(ball.position.x, 0.02, ball.position.z)
    ground.scale.setScalar(0.50 + ball.position.y * 0.13)
    ground.material.opacity = 1 / (1 + ball.position.y * 0.75)
    if (flight?.made && !this.wasMade) this.netAge = 0
    this.wasMade = !!flight?.made
    this.netAge += dt
    const pull = Math.sin(this.netAge * 23) * Math.exp(-this.netAge * 6)
    const force = flight?.dunk ? 1.45 : 1
    net.scale.set(1 + 0.18 * pull * force, 1 + 0.52 * pull * force, 1 + 0.18 * pull * force)
    renderer.render(this.scene, this.camera)

    // A sustained drop changes the 3D buffer only. HUD text stays at native resolution.
    this.elapsed += dt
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
  }

  dispose() {
    this.primary.dispose()
    this.rival?.dispose()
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
