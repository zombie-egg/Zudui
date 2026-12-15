import * as THREE from 'three'

import { OUTDOOR, ROOMS, roomAt, type RoomId } from '@/lib/hall-zones'
import { mergeMeshes, staticMeshes, type Bounds, type Collider } from './kit'
import { campus } from './world-campus'
import { activityRoom, auditorium, canteen, cucEsports, languageLab, libraryHall, poolHall, sportsHall, stadiumBowl } from './world-interiors'
import type { Ctx, Door, Label } from './world-kit'
import { petalTex } from './world-textures'

export type World = {
  group: THREE.Group
  colliders: Collider[]
  doors: Door[]
  labels: Label[]
  /** 某点所在区域的可行走范围（室外或某个房间） */
  boundsAt: (x: number, z: number) => Bounds
  update: (t: number, dt: number, px: number, pz: number) => void
  dispose: () => void
}

const ROOM_BUILDERS: Record<RoomId, (ctx: Ctx) => void> = {
  library: libraryHall,
  stadium: stadiumBowl,
  esports: cucEsports,
  canteen,
  language: languageLab,
  activity: activityRoom,
  pool: poolHall,
  gym: sportsHall,
  hall: auditorium,
}

// 整个组队大厅：Q 版校园（室外）+ 各栋楼的室内
export function buildWorld(): World {
  const root = new THREE.Group()
  const ctx: Ctx = { root, parent: root, ox: 0, oz: 0, colliders: [], geos: [], mats: [], textures: [], tickers: [], fades: [], glows: new Map(), doors: [], labels: [] }

  // 室内房间先搭，校园的行道树会避开所有门口
  for (const [id, r] of Object.entries(ROOMS) as [RoomId, (typeof ROOMS)[RoomId]][]) {
    const g = new THREE.Group()
    g.position.set(r.x, 0, r.z)
    root.add(g)
    ctx.parent = g
    ctx.ox = r.x
    ctx.oz = r.z
    ROOM_BUILDERS[id](ctx)
  }
  ctx.parent = root
  ctx.ox = 0
  ctx.oz = 0
  campus(ctx)

  // 会遮挡角色的建筑：每栋单独一套材质，角色走到楼后面时淡出
  for (const f of ctx.fades) {
    const clones = new Map<string, THREE.Material>()
    const meshes: THREE.Mesh[] = []
    f.walls.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      const src = m.material as THREE.Material
      let c = clones.get(src.uuid)
      if (!c) {
        c = src.clone()
        c.transparent = true
        clones.set(src.uuid, c)
        ctx.mats.push(c)
      }
      m.material = c
      meshes.push(m)
    })
    f.mats = [...clones.values()]
    ctx.geos.push(...mergeMeshes(f.walls, meshes, null))
    for (const c of [...f.walls.children]) if (!(c as THREE.Mesh).isMesh) c.removeFromParent()
  }

  // 其余静态物体合并成少量网格；轮廓由像素后期按深度统一描出
  const meshes = staticMeshes(root)
  const ground = meshes.filter((m) => m.userData.noOutline && m.geometry.type === 'PlaneGeometry' && m.parent === root)
  ctx.geos.push(...mergeMeshes(root, meshes.filter((m) => !ground.includes(m)), null))
  for (const g of [...root.children]) if (g.type === 'Group' && !g.userData.dynamic && !hasDynamic(g)) g.removeFromParent()

  // 飘落的花瓣：只在室外、围绕玩家附近
  const petalCount = 90
  const petalPos = new Float32Array(petalCount * 3)
  const seeds: number[] = []
  for (let i = 0; i < petalCount; i++) {
    petalPos[i * 3] = (Math.random() - 0.5) * 30
    petalPos[i * 3 + 1] = Math.random() * 8
    petalPos[i * 3 + 2] = (Math.random() - 0.5) * 30
    seeds.push(Math.random() * 10)
  }
  const petalGeo = new THREE.BufferGeometry()
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3))
  const petalTexture = petalTex()
  const petalMat = new THREE.PointsMaterial({ size: 4, map: petalTexture, transparent: true, depthWrite: false, sizeAttenuation: false })
  const petals = new THREE.Points(petalGeo, petalMat)
  petals.frustumCulled = false
  root.add(petals)
  ctx.geos.push(petalGeo)
  ctx.mats.push(petalMat)
  ctx.textures.push(petalTexture)

  const outdoor: Bounds = { minX: OUTDOOR.minX, maxX: OUTDOOR.maxX, minZ: OUTDOOR.minZ, maxZ: OUTDOOR.maxZ }
  const roomBounds = new Map<RoomId, Bounds>()
  for (const [id, r] of Object.entries(ROOMS) as [RoomId, (typeof ROOMS)[RoomId]][]) {
    roomBounds.set(id, { minX: r.x - r.w / 2 + 0.4, maxX: r.x + r.w / 2 - 0.4, minZ: r.z - r.d / 2 + 0.4, maxZ: r.z + r.d / 2 - 0.4 })
  }

  return {
    group: root,
    colliders: ctx.colliders,
    doors: ctx.doors,
    labels: ctx.labels,
    boundsAt(x, z) {
      const id = roomAt(x, z)
      return id ? roomBounds.get(id)! : outdoor
    },
    update(t, dt, px, pz) {
      for (const tick of ctx.tickers) tick(t, dt)
      // 从角色胸口沿视线方向（镜头在右前上方）往回看，穿过哪栋楼就把哪栋楼淡出
      for (const f of ctx.fades) {
        const b = f.box
        const lo = Math.max(0, b.minX - 0.4 - px, b.minZ - 0.4 - pz)
        const hi = Math.min(b.maxX + 0.4 - px, b.maxZ + 0.4 - pz, ((b.h - 0.9) * 20) / 19)
        const target = lo <= hi ? 0.2 : 1
        if (Math.abs(f.o - target) < 0.005) continue
        f.o += (target - f.o) * Math.min(1, dt * 6)
        for (const m of f.mats) {
          m.opacity = f.o
          m.depthWrite = f.o > 0.95
        }
      }
      petals.visible = px < OUTDOOR.maxX + 10
      if (!petals.visible) return
      for (let i = 0; i < petalCount; i++) {
        const k = i * 3
        const s = seeds[i]
        petalPos[k] += (Math.sin(t * 0.8 + s) * 0.4 + 0.35) * dt
        petalPos[k + 1] -= (0.45 + (s % 1) * 0.3) * dt
        petalPos[k + 2] += Math.cos(t * 0.6 + s) * 0.3 * dt
        if (petalPos[k + 1] < 0 || Math.abs(petalPos[k] - px) > 16 || Math.abs(petalPos[k + 2] - pz) > 16) {
          petalPos[k] = px + (Math.random() - 0.5) * 30
          petalPos[k + 1] = 6 + Math.random() * 3
          petalPos[k + 2] = pz + (Math.random() - 0.5) * 30
        }
      }
      petalGeo.attributes.position.needsUpdate = true
    },
    dispose() {
      for (const g of ctx.geos) g.dispose()
      for (const m of ctx.mats) m.dispose()
      for (const t of ctx.textures) t.dispose()
    },
  }
}

function hasDynamic(o: THREE.Object3D): boolean {
  if (o.userData.dynamic) return true
  return o.children.some(hasDynamic)
}
