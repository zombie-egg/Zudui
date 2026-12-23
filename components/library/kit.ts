import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Block = [number, number, number, number]
type Batch = { g: T.BufferGeometry; mat: string; matrices: T.Matrix4[]; colors: T.Color[] }
const up = new T.Vector3(0, 1, 0)
const axis = new T.Vector3()
const surface = {
  wood: '#e0b587',
  oak: '#bb8255',
  walnut: '#774835',
  steel: '#afbabc',
  light: '#fff3df',
  sky: '#fffefe',
  glass: '#a2cac8',
}
const side = T.DoubleSide
function texture(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

// Components share a geometry and material within each part of the building.
// Large batches are split at room boundaries for frustum culling.
export class Kit {
  private batches = new Map<string, Batch>()
  private mats = new Map<string, T.Material>()
  private custom = new Map<string, T.BufferGeometry[]>()
  private colors = new Map<string, T.Color>()
  private geos = new Map<string, T.BufferGeometry>()
  private shade: T.CanvasTexture
  private grain: T.CanvasTexture
  readonly blocks: Block[] = []
  constructor(readonly scene: T.Scene) {
    this.shade = texture(96, 96, (c) => {
      const g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
      g.addColorStop(0, '#251807fc')
      g.addColorStop(0.55, '#301c0eb0')
      g.addColorStop(1, '#301c0e00')
      c.fillStyle = g
      c.fillRect(0, 0, 96, 96)
    })
    this.grain = texture(256, 256, (c) => {
      c.fillStyle = '#fff'
      c.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 256; i++) {
        c.fillStyle = 'rgba(70,36,5,' + (0.06 + 0.05 * Math.sin(i * 13.7)) + ')'
        c.fillRect(0, i, 256, 1)
      }
    })
  }
  block(x: number, z: number, w: number, d: number) {
    this.blocks.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2])
  }
  private color(m: string) {
    if (!this.colors.has(m)) this.colors.set(m, new T.Color(surface[m as keyof typeof surface] || m))
    return this.colors.get(m)!
  }
  private kind(m: string) {
    if (m.startsWith('shadow')) return m
    if (['wood', 'walnut', 'oak'].includes(m)) return 'grain'
    return m in surface ? m : 'solid'
  }
  private material(m: string) {
    if (!this.mats.has(m)) {
      const mat =
        m === 'light' || m === 'sky'
          ? new T.MeshBasicMaterial({ color: 0xffffff, side, toneMapped: false })
          : m === 'glass'
            ? new T.MeshPhongMaterial({
                side,
                transparent: true,
                opacity: 0.22,
                depthWrite: false,
                specular: 0xffffff,
                shininess: 46,
              })
            : m.startsWith('shadow')
              ? new T.MeshBasicMaterial({
                  map: this.shade,
                  depthWrite: false,
                  transparent: true,
                  opacity: Number(m.slice(6)),
                })
              : new T.MeshPhongMaterial({
                  side,
                  specular: m === 'steel' ? 0xb9c5ce : 0x141315,
                  shininess: m === 'steel' ? 30 : 16,
                  map: m === 'grain' ? this.grain : null,
                })
      if (mat instanceof T.MeshPhongMaterial) {
        // Simulate daylight falloff from the atrium and warm light reflected
        // from the floor. World-space shading stays fixed when looking around.
        mat.onBeforeCompile = (shader) => {
          shader.vertexShader =
            'varying vec3 vRoom;\n' +
            shader.vertexShader.replace(
              '#include <project_vertex>',
              `
            #include <project_vertex>
            vec4 pt = vec4(transformed,1.);
            #ifdef USE_INSTANCING
              pt = instanceMatrix * pt;
            #endif
            vRoom=(modelMatrix*pt).xyz;
          `,
            )
          shader.fragmentShader =
            'varying vec3 vRoom;\n' +
            shader.fragmentShader.replace(
              '#include <opaque_fragment>',
              `
            float rim = max(abs(vRoom.x)/14.5,abs(vRoom.z)/12.);
            float depth = smoothstep(.84,1.4,rim);
            float sun = 1.-smoothstep(.52,1.09,rim);
            float column = 1.-smoothstep(0.,.91,mod(max(vRoom.y,.0),5.42));
            float upper = smoothstep(4.68,5.51,vRoom.y);
            float ground = smoothstep(0.,.32,vRoom.y);
            float edge = smoothstep(28.,32.,abs(vRoom.x));
            vec2 bulbs=sin(vRoom.xz*vec2(1.12,1.19));
            float lamp = exp(-2.2*dot(bulbs,bulbs));
            outgoingLight *= (1.03+.25*sun+.38*edge- .42*depth*upper-.17*column)*(.76+.24*ground);
            outgoingLight += diffuseColor.rgb*(vec3(.20,.13,.07)*(.35+.85*lamp)*depth*(.45+upper)+vec3(.08,.1,.11)*sun);
            #include <opaque_fragment>
          `,
            )
        }
      }
      this.mats.set(m, mat)
    }
    return this.mats.get(m)!
  }
  private part(
    id: string,
    geo: () => T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: string,
    rot: T.Quaternion | number,
  ) {
    const mat = this.kind(m)
    const zone = y > 4.4 ? 'up' : x < -16 ? 'west' : x > 16 ? 'east' : z < -14 ? 'north' : 'hall'
    const key = zone + mat + id
    let b = this.batches.get(key)
    if (!b) {
      if (!this.geos.has(id)) this.geos.set(id, geo())
      b = { g: this.geos.get(id)!, mat, matrices: [], colors: [] }
      this.batches.set(key, b)
    }
    const q = typeof rot === 'number' ? new T.Quaternion().setFromAxisAngle(up, rot) : rot
    b.matrices.push(new T.Matrix4().compose(new T.Vector3(x, y, z), q, new T.Vector3(w, h, d)))
    b.colors.push(this.color(mat.startsWith('shadow') ? 'white' : m))
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, m: string, yaw = 0) {
    this.part('cube', () => new T.BoxGeometry(), x, y, z, w, h, d, m, yaw)
  }
  cyl(x: number, y: number, z: number, rt: number, rb: number, h: number, m: string, n = 24) {
    const r = Math.max(rt, rb)
    if (!r) return
    this.part(
      'col' + n + '-' + (rt / r).toFixed(2) + '-' + (rb / r).toFixed(2),
      () => new T.CylinderGeometry(rt / r, rb / r, 1, n),
      x,
      y,
      z,
      r,
      h,
      r,
      m,
      0,
    )
  }
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, m: string, yaw = 0) {
    this.part('sphere', () => new T.SphereGeometry(1, 12, 8), x, y, z, rx, ry, rz, m, yaw)
  }
  rod(x: number, y: number, z: number, u: number, v: number, t: number, r: number, m: string) {
    axis.set(u - x, v - y, t - z)
    const length = axis.length()
    if (length < 0.00001) return
    this.part(
      'rod',
      () => new T.CylinderGeometry(1, 1, 1, 8),
      0.5 * (x + u),
      0.5 * (y + v),
      0.5 * (z + t),
      r,
      length,
      r,
      m,
      new T.Quaternion().setFromUnitVectors(up, axis.normalize()),
    )
  }
  shadow(x: number, z: number, w: number, d: number, opacity = 0.34) {
    this.part(
      'ao',
      () => new T.PlaneGeometry().rotateX(-Math.PI / 2),
      x,
      0.009,
      z,
      w,
      1,
      d,
      'shadow' + opacity.toFixed(1),
      0,
    )
  }
  mesh(g: T.BufferGeometry, m: string, x = 0, y = 0, z = 0, yaw = 0) {
    // Normalize indexed and unindexed custom sections before batching.
    if (!g.attributes.normal) g.computeVertexNormals()
    if (!g.attributes.uv)
      g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
    const buf = g.index ? g.toNonIndexed() : g.clone()
    buf.rotateY(yaw).translate(x, y, z)
    const kind = this.kind(m)
    const c = this.color(m),
      colors = new Float32Array(buf.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
    buf.setAttribute('color', new T.BufferAttribute(colors, 3))
    if (!this.custom.has(kind)) this.custom.set(kind, [])
    this.custom.get(kind)!.push(buf)
  }
  panel(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    yaw: number,
    draw: (c: CanvasRenderingContext2D, W: number, H: number) => void,
    alpha = false,
  ) {
    const W = 768,
      H = Math.min(1024, Math.max(64, Math.round((W * h) / w)))
    const map = texture(W, H, (c) => draw(c, W, H))
    const mat = new T.MeshBasicMaterial({ map, transparent: alpha, alphaTest: 0.03, toneMapped: false })
    const q = new T.Mesh(new T.PlaneGeometry(w, h), mat)
    q.position.set(x, y, z)
    q.rotation.y = yaw
    this.scene.add(q)
    return q
  }
  label(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    bg: string,
    ink: string,
    yaw = 0,
  ) {
    this.panel(
      x,
      y,
      z,
      w,
      h,
      yaw,
      (c, W, H) => {
        c.fillStyle = bg
        c.fillRect(0, 0, W, H)
        c.fillStyle = ink
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.font = 'bold ' + Math.round(H * 0.67) + 'px "Microsoft YaHei", sans-serif'
        c.fillText(text, W / 2, H * 0.52, W * 0.9)
      },
      bg === 'transparent',
    )
  }
  plant(x: number, z: number, h = 1.6) {
    const s = h / 1.6
    this.shadow(x, z, s, s, 0.52)
    this.cyl(x, 0.23 * s, z, 0.25 * s, 0.16 * s, 0.46 * s, '#f8f6f2')
    this.cyl(x, 0.46 * s, z, 0.235 * s, 0.235 * s, 0.012, '#382e25')
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4,
        r = (0.22 + (i % 4) * 0.064) * s,
        t = h * (0.95 - (i % 5) * 0.088)
      const u = x + r * Math.cos(a),
        v = z + r * Math.sin(a)
      this.rod(x, 0.4 * s, z, u, t, v, 0.009 * s, '#40502f')
      this.part(
        'leaf',
        () => new T.SphereGeometry(1, 8, 5),
        u,
        t - 0.09 * s,
        v,
        0.075 * s,
        0.23 * s,
        0.032 * s,
        ['#35593c', '#45714a', '#678944', '#254b3d'][i % 4],
        new T.Quaternion().setFromEuler(new T.Euler(0.89, a, 0.22)),
      )
    }
    this.block(x, z, 0.43 * s, 0.43 * s)
  }
  finish() {
    for (const { g, mat, matrices, colors } of this.batches.values()) {
      const inst = new T.InstancedMesh(g, this.material(mat), matrices.length)
      for (let i = 0; i < matrices.length; i++) {
        inst.setMatrixAt(i, matrices[i])
        inst.setColorAt(i, colors[i])
      }
      this.scene.add(inst)
    }
    for (const [kind, list] of this.custom) {
      const mat = this.material(kind).clone()
      mat.onBeforeCompile = this.material(kind).onBeforeCompile
      mat.vertexColors = true
      const geo = mergeGeometries(list)
      this.scene.add(new T.Mesh(geo, mat))
      list.forEach((g) => g.dispose())
    }
    this.batches.clear()
    this.custom.clear()
  }
}
