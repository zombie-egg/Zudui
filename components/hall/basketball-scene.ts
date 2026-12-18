import * as THREE from 'three'

import { BALL_RADIUS, ballInHand, type Court } from '@/lib/basketball'
import type { Figure } from '@/lib/figure'
import { ROOMS } from '@/lib/hall-zones'
import { buildCharacter, type Character } from './character'
import { toon } from './kit'

export type CourtFrame = { court: Court; side: 0 | 1; opponent?: Figure | null }
const GYM = ROOMS.gym

export class BasketballScene {
  readonly root = new THREE.Group()
  private primary: Character
  private rival: Character | null = null
  private rivalFigure: Figure | null | undefined
  private ball: THREE.Mesh
  private seams: THREE.TorusGeometry
  private shadow: THREE.Mesh
  private initialized = false
  private flightAge = 0

  constructor(figure: Figure | null, readonly frame: (dt: number) => CourtFrame) {
    this.root.position.set(GYM.x, 0, GYM.z)
    this.primary = buildCharacter(figure)
    this.root.add(this.primary.root)
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_RADIUS, 20, 14), toon('#ef8a38'))
    this.ball.castShadow = true
    this.seams = new THREE.TorusGeometry(BALL_RADIUS - 0.001, 0.008, 5, 28)
    for (const [x, y] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]]) {
      const seam = new THREE.Mesh(this.seams, toon('#65331c'))
      seam.rotation.set(x, y, 0)
      this.ball.add(seam)
    }
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.19, 16), new THREE.MeshBasicMaterial({
      color: '#503827', transparent: true, opacity: 0.22, depthWrite: false,
    }))
    this.shadow.rotation.x = -Math.PI / 2
    this.root.add(this.ball, this.shadow)
  }

  update(dt: number, time: number) {
    const { court, side, opponent } = this.frame(dt)
    if (opponent !== this.rivalFigure) {
      this.rival?.root.removeFromParent()
      this.rival?.dispose()
      this.rival = opponent === undefined ? null : buildCharacter(opponent)
      this.rivalFigure = opponent
      if (this.rival) this.root.add(this.rival.root)
    }
    if (court.ball) this.flightAge = court.ball.age
    const alpha = this.initialized ? 1 - Math.exp(-dt * 26) : 1
    for (const i of [0, 1] as const) {
      const char = i === side ? this.primary : this.rival
      if (!char) continue
      const pose = court.players[i]
      const root = char.root
      root.position.x += (pose.x - root.position.x) * alpha
      root.position.z += (pose.z - root.position.z) * alpha
      const delta = pose.dir - root.rotation.y
      root.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * alpha
      char.animate(time, pose.moving ? 0.95 : 0)
      if (pose.charging) char.holdBall(0.85)
      else if (i === court.turn && court.ball && this.flightAge < 0.30) char.holdBall(1 - this.flightAge / 0.60)
    }

    const owner = court.players[court.turn]
    const b = court.ball ?? ballInHand(owner)
    const dribble = !court.ball && !owner.charging && owner.moving
    this.ball.position.set(b.x, dribble ? BALL_RADIUS + Math.abs(Math.cos(time * 9)) * 0.77 : b.y, b.z)
    if (court.ball || dribble) this.ball.rotation.x -= dt * 12
    this.shadow.position.set(b.x, 0.025, b.z)
    this.shadow.scale.setScalar(1 + b.y * 0.24)
    ;(this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.24 / (1 + b.y * 0.5)
    this.initialized = true
  }

  dispose() {
    this.root.removeFromParent()
    this.primary.dispose()
    this.rival?.dispose()
    this.ball.geometry.dispose()
    this.seams.dispose()
    this.shadow.geometry.dispose()
    ;(this.shadow.material as THREE.Material).dispose()
  }
}
