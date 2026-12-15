import * as THREE from 'three'

import { PLAZA, WORLD, ZONES, type ZoneId } from '@/lib/hall-zones'
import { mergeMeshes, staticMeshes, type Bounds, type Collider } from './kit'
import { flat, texMat, type Ctx } from './world-kit'
import { esports, examRoom, gym, library, restaurant, unRoom } from './world-rooms-a'
import { mall, parking, plaza, surroundings, travel } from './world-rooms-b'
import { lab, maker, pool, stage, studio, track, training } from './world-lian'
import { grassTex, pathTex, petalTex } from './world-textures'

export type World = {
  group: THREE.Group
  colliders: Collider[]
  bounds: Bounds
  update: (t: number, dt: number, px: number, pz: number) => void
  dispose: () => void
}

const BUILDERS: Record<Exclude<ZoneId, 'plaza'>, (ctx: Ctx) => void> = {
  ride: parking, food: restaurant, library, gym, bupt: esports, shop: mall, muc: unRoom,
  class: examRoom, bay: travel, lab, uestc: maker, pool, stage, media: studio, track, bsu: training,
}

export function buildWorld(): World {
  const root = new THREE.Group()
  const ctx: Ctx = { root, parent: root, ox: 0, oz: 0, colliders: [], geos: [], mats: [], textures: [], tickers: [], fades: [], glows: new Map() }

  // 草地与道路
  flat(ctx, 200, 140, texMat(ctx, grassTex(50, 35)), 0, 0, 0).receiveShadow = true
  const path = (w: number, d: number, x: number, z: number) => flat(ctx, w, d, texMat(ctx, pathTex(w / 4, d / 4)), x, 0.02, z)
  path(WORLD.width + 4, 4, 0, -10)
  path(WORLD.width + 4, 4, 0, 10)
  for (const x of [-40, -20, 20, 40]) path(4, 64, x, 0)
  path(4, 22, 0, -21)
  path(4, 22, 0, 21)

  const place = (x: number, z: number, build: (c: Ctx) => void) => {
    const g = new THREE.Group()
    g.position.set(x, 0, z)
    root.add(g)
    ctx.parent = g
    ctx.ox = x
    ctx.oz = z
    build(ctx)
  }
  place(PLAZA.x, PLAZA.z, plaza)
  for (const zone of ZONES) place(zone.x, zone.z, BUILDERS[zone.id])
  place(0, 0, surroundings)
  ctx.parent = root

  // 可以变透明的墙：每个房间单独一套材质，角色走到墙后时淡出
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

  // 其余静态物体合并成少量网格
  const meshes = staticMeshes(root)
  const ground = meshes.filter((m) => m.userData.noOutline && m.geometry.type === 'PlaneGeometry' && m.parent === root)
  // 轮廓改由像素后期按深度统一描出，这里不再生成描边壳
  ctx.geos.push(...mergeMeshes(root, meshes.filter((m) => !ground.includes(m)), null))
  for (const g of [...root.children]) if (g.type === 'Group' && !g.userData.dynamic && !hasDynamic(g)) g.removeFromParent()

  // 飘落的樱花花瓣：始终围绕玩家附近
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

  const bounds: Bounds = { minX: -WORLD.width / 2 + 1, maxX: WORLD.width / 2 - 1, minZ: -WORLD.depth / 2 + 1, maxZ: WORLD.depth / 2 - 1 }

  return {
    group: root,
    colliders: ctx.colliders,
    bounds,
    update(t, dt, px, pz) {
      for (const tick of ctx.tickers) tick(t, dt)
      for (const f of ctx.fades) {
        const lx = px - f.cx
        const lz = pz - f.cz
        const behind = (lz < -7.6 && lz > -13 && lx > -13 && lx < 8.4) || (lx < -7.6 && lx > -13 && lz > -13 && lz < 8.4)
        const target = behind ? 0.18 : 1
        if (Math.abs(f.o - target) < 0.005) continue
        f.o += (target - f.o) * Math.min(1, dt * 6)
        for (const m of f.mats) {
          m.opacity = f.o
          m.depthWrite = f.o > 0.95
        }
      }
      // 花瓣缓缓飘落，飘出范围后回到玩家上方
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
