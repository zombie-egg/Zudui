import * as THREE from 'three'
import { HOOP, type Court } from '../../lib/basketball'

const ink = {
  dash: new THREE.Color('#36aeff'), cross: new THREE.Color('#00eedc'),
  between: new THREE.Color('#ffb312'), behind: new THREE.Color('#b774ff'),
  green: new THREE.Color('#00ed98'), dunk: new THREE.Color('#ff641e'),
  gold: new THREE.Color('#ffdc52'), white: new THREE.Color('#ffffec'),
}
const rim = new THREE.Vector3(HOOP.x, HOOP.y + 0.03, HOOP.z)
const samples = 30
const capacity = 1536 // 29 × 18 trail vertices + 2 × 48 × 6 rings + 28 × 6 sparks
type Impact = 'dunk' | 'green' | 'block' | 'fall'

// One dynamic batch in court coordinates. No postprocessing, textures or per-particle objects.
export class CourtEffects {
  private positions = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage)
  private colors = new THREE.BufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage)
  private geometry = new THREE.BufferGeometry()
  readonly mesh = new THREE.Mesh(this.geometry, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true,
  }))
  private count = 0
  private clock = 0
  private path = Array.from({ length: samples }, () => ({ v: new THREE.Vector3(), time: -1 }))
  private head = 0
  private length = 0
  private tint = ink.cross
  private possession = -1
  private impact?: Impact
  private origin = new THREE.Vector3()
  private age = 1
  private wasDown = false
  private fired = -1
  private right = new THREE.Vector3()
  private up = new THREE.Vector3()
  private view = new THREE.Vector3()
  private normal = new THREE.Vector3()
  private endNormal = new THREE.Vector3()
  private a = new THREE.Vector3()
  private b = new THREE.Vector3()
  private c = new THREE.Vector3()
  private d = new THREE.Vector3()

  constructor() {
    this.geometry.setAttribute('position', this.positions)
    this.geometry.setAttribute('color', this.colors)
    this.mesh.visible = false
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 3
  }

  reset() {
    this.mesh.visible = false
    this.length = 0
    this.impact = undefined
    this.wasDown = false
    this.fired = -1
  }

  private vertex(v: THREE.Vector3, tint: THREE.Color, alpha: number) {
    this.positions.setXYZ(this.count, v.x, v.y, v.z)
    this.colors.setXYZW(this.count++, tint.r, tint.g, tint.b, alpha)
  }

  private quad(color: THREE.Color, start: number, end: number) {
    this.vertex(this.a, color, start)
    this.vertex(this.b, color, start)
    this.vertex(this.c, color, end)
    this.vertex(this.c, color, end)
    this.vertex(this.b, color, start)
    this.vertex(this.d, color, end)
  }

  private trail(ball: THREE.Vector3, tint?: THREE.Color) {
    // Sample by elapsed time. Never draw a line from a rebound to the next check-in.
    if (tint) {
      const prev = this.path[this.head]
      if (this.clock - prev.time > 0.14 || prev.v.distanceToSquared(ball) > 2.25) this.length = 0
      if (!this.length || this.clock - prev.time >= 0.007) {
        this.head = (this.head + 1) % samples
        this.length = Math.min(this.length + 1, samples)
        this.path[this.head].time = this.clock
      }
      this.path[this.head].v.copy(ball)
      this.tint = tint
    }
    const life = this.tint === ink.green ? 0.135 : 0.205
    for (let i = 1; i < this.length; i++) {
      const from = this.path[(this.head + samples - i + 1) % samples]
      const to = this.path[(this.head + samples - i) % samples]
      const s = 1 - (this.clock - from.time) / life
      if (s <= 0) { this.length = i - 1; break }
      const t = Math.max(0, 1 - (this.clock - to.time) / life)
      // Use the same edge for both adjacent segments so tight bounces cannot split the ribbon.
      const n = this.normal
      const m = this.endNormal
      if (i === 1) n.subVectors(from.v, to.v).cross(this.view).normalize()
      else n.copy(m)
      const after = i + 1 < this.length ? this.path[(this.head + samples - i - 1) % samples].v : to.v
      m.subVectors(from.v, after).cross(this.view).normalize()
      if (n.dot(m) < 0) m.negate()
      for (let band = 0; band < 3; band++) {
        const w = band === 0 ? 0.105 : band === 1 ? 0.023 : 0.011
        const offset = band === 2 ? 0.15 : 0
        this.a.copy(from.v).addScaledVector(n, (offset + w) * s)
        this.b.copy(from.v).addScaledVector(n, (offset - w) * s)
        this.c.copy(to.v).addScaledVector(m, (offset + w) * t)
        this.d.copy(to.v).addScaledVector(m, (offset - w) * t)
        const opacity = band === 0 ? 0.78 : 0.97
        this.quad(band === 1 ? ink.white : this.tint, s * opacity, t * opacity)
      }
    }
  }

  private ring(radius: number, width: number, color: THREE.Color, alpha: number) {
    const o = this.origin
    this.c.set(o.x + radius, o.y, o.z)
    this.d.set(o.x + radius + width, o.y, o.z)
    for (let i = 1; i <= 48; i++) {
      const x = Math.cos(i * Math.PI / 24), z = Math.sin(i * Math.PI / 24)
      this.a.copy(this.c)
      this.b.copy(this.d)
      this.c.set(o.x + radius * x, o.y, o.z + radius * z)
      this.d.set(o.x + (radius + width) * x, o.y, o.z + (radius + width) * z)
      this.quad(color, alpha, alpha)
    }
  }

  private burst() {
    const slam = this.impact === 'dunk', down = this.impact === 'fall'
    const color = slam ? ink.dunk : down ? ink.gold : this.impact === 'block' ? ink.dash : ink.green
    const t = Math.min(1, this.age / (slam ? 0.51 : 0.34))
    if (t >= 1) { this.impact = undefined; return }
    const fade = 1 - t * t
    const radius = 0.29 + (slam ? 0.86 : 0.64) * t * (2 - t)
    this.ring(radius, (slam ? 0.098 : 0.074) * fade, color, fade)
    this.ring(radius * 0.84, 0.034 * fade, ink.white, fade)
    const rays = slam ? 28 : 14
    for (let i = 0; i < rays; i++) {
      const angle = i * 2.4, cos = Math.cos(angle), sin = down ? Math.abs(Math.sin(angle)) : Math.sin(angle)
      const speed = (i % 5) * 0.15 + 0.65
      const dist = 0.26 + (slam ? 1.46 : 0.98) * speed * t
      const width = (i % 2 ? 0.02 : 0.045) * fade
      const len = speed * (slam ? 0.32 : 0.18) * fade
      this.a.copy(this.origin).addScaledVector(this.right, cos * dist).addScaledVector(this.up, sin * dist)
      this.a.y += (down ? 0.3 : 0.12) * t - 0.46 * t * t
      this.d.copy(this.a).addScaledVector(this.right, cos * len).addScaledVector(this.up, sin * len)
      this.b.copy(this.a).addScaledVector(this.right, -sin * width).addScaledVector(this.up, cos * width)
      this.c.copy(this.a).addScaledVector(this.right, sin * width).addScaledVector(this.up, -cos * width)
      this.a.addScaledVector(this.right, -cos * len * 0.65).addScaledVector(this.up, -sin * len * 0.65)
      const tint = i % 3 === 0 ? ink.white : slam && i % 2 ? ink.gold : color
      this.quad(tint, fade, fade * 0.88)
    }
  }

  update(court: Court, ball: THREE.Vector3, camera: THREE.Camera, dt: number, made: boolean) {
    const p = court.players[court.turn], defender = court.players[1 - court.turn]
    const shot = court.ball
    this.count = 0
    this.clock += dt
    this.age += dt
    if (court.turn !== this.possession) this.length = 0
    this.possession = court.turn
    const down = !!defender.fall
    if (down && !this.wasDown) {
      this.origin.set(defender.x, 0.055, defender.z)
      this.age = 0
      this.impact = 'fall'
    }
    this.wasDown = down
    const blocked = court.result === 'blocked'
    if (shot && this.fired !== court.attempts && (made || blocked)) {
      this.fired = court.attempts
      this.impact = blocked ? 'block' : shot.dunk ? 'dunk' : court.shot === 'green' ? 'green' : undefined
      this.origin.copy(blocked ? ball : rim)
      this.age = 0
    }
    const color = !shot ? p.dashLeft > 0 ? ink[p.move] : undefined :
      blocked || shot.made ? undefined : shot.dunk ? ink.dunk : court.shot === 'green' ? ink.green :
        shot.finish === 'reverse' || shot.finish === 'clutch' ? ink.behind : undefined
    this.mesh.visible = false
    if (!this.impact && !color && !this.length) return
    this.right.set(1, 0, 0).applyQuaternion(camera.quaternion)
    this.up.set(0, 1, 0).applyQuaternion(camera.quaternion)
    this.view.set(0, 0, 1).applyQuaternion(camera.quaternion)
    this.trail(ball, color)
    if (this.impact) this.burst()
    if (!this.count) return
    this.geometry.setDrawRange(0, this.count)
    this.positions.needsUpdate = this.colors.needsUpdate = true
    this.mesh.visible = true
  }

  dispose() {
    this.geometry.dispose()
    this.mesh.material.dispose()
  }
}
