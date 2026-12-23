import * as T from 'three'
import { buildExterior, exteriorViews } from './exterior'
import { buildInterior, onGallery } from './atrium'
import { wingViews } from './wings'
import { foyerView } from './foyer'

const views = {
  ...exteriorViews,
  foyer: foyerView,
  hall: { eye: [1.4, 1.68, 10.4], target: [-1.6, 5.3, -8.2], fov: 63 },
  stair: { eye: [-3, 1.65, -1.14], target: [-10.32, 5.6, -7.18], fov: 72 },
  balcony: { eye: [3.4, 7.09, 13.54], target: [-3.6, 4.7, -4.85], fov: 68 },
  ...wingViews,
} as const
export type Place = keyof typeof views
const mobileTarget: Partial<Record<Place, number[]>> = {
  reading: [-25, 1.36, 3.58],
  loan: [25, 1.44, 4.84],
  cafe: [-4.55, 1.61, -22.72],
  hall: [-2.86, 6.1, -9.4],
}
const clamp = T.MathUtils.clamp
const V = T.Vector3
const navKeys = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
function release(scene: T.Scene) {
  const resources = new Set<T.BufferGeometry | T.Material | T.Texture>()
  scene.traverse((obj) => {
    if (obj instanceof T.DirectionalLight) obj.shadow.dispose()
    if (!(obj instanceof T.Mesh)) return
    resources.add(obj.geometry)
    if (obj instanceof T.InstancedMesh) obj.dispose()
    for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      resources.add(m)
      if (m.map) resources.add(m.map)
    }
  })
  resources.forEach((r) => r.dispose())
  scene.clear()
}
export function createViewer(
  canvas: HTMLCanvasElement,
  ready: () => void,
  location: (x: number, z: number, yaw: number, spot: Place) => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const camera = new T.PerspectiveCamera()
  camera.rotation.order = 'YXZ'
  const inside = new T.Scene(),
    outside = new T.Scene()
  let interior: ReturnType<typeof buildInterior> | undefined
  let mode: Place = 'hall',
    out = false,
    aspect = 0,
    fov = 63,
    zoom = 1,
    look = 0,
    pitch = 0,
    desiredLook = 0,
    desiredPitch = 0
  let frame = 0,
    last = 0,
    dirty = true,
    first = true,
    waiting = false
  const center = new V(),
    eye = new V(),
    velocity = new V(),
    walk = new V(),
    path = new V()
  const held = new Set<string>(),
    fingers = new Map<number, T.Vector2>()
  let orbit = 0,
    stickX = 0,
    stickY = 0,
    travel = false,
    downX = 0,
    downY = 0,
    moved = false
  let nextPos = 0
  const controls = new AbortController(),
    opts = { signal: controls.signal }
  function redraw() {
    dirty = true
    if (!frame) frame = requestAnimationFrame(tick)
  }
  function lens() {
    camera.fov = out ? fov : clamp(fov * zoom, 32, 87)
    camera.aspect = aspect
    camera.near = out ? 0.14 : 0.045
    camera.far = out ? 2200 : 180
    camera.updateProjectionMatrix()
    redraw()
  }
  function reset() {
    const v = views[mode],
      narrow = aspect < 0.85
    fov = v.fov
    if (narrow && !out) fov = mode === 'hall' ? 79 : mode === 'stair' ? 83 : 76
    eye.fromArray(v.eye)
    center.fromArray((narrow && mobileTarget[mode]) || v.target)
    const delta = center.clone().sub(eye)
    orbit =
      delta.length() *
      (out ? clamp((mode === 'gate' ? 0.8 : 0.9) / aspect, 1, mode === 'gate' ? 1.2 : 1.55) : 1)
    desiredLook = look = Math.atan2(-delta.x, -delta.z)
    desiredPitch = pitch = Math.atan2(delta.y, Math.hypot(delta.x, delta.z))
    zoom = 1
    travel = false
    velocity.set(0, 0, 0)
    nextPos = 0
    lens()
  }
  function show(id: Place) {
    clearInput()
    mode = id
    out = id === 'gate' || id === 'aerial'
    if (out && !outside.children.length) buildExterior(outside)
    if (!out && !interior) interior = buildInterior(inside)
    reset()
    waiting = true
  }
  let stillRatio = 1,
    walkRatio = 1
  function resize() {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight)
    stillRatio = Math.min(window.devicePixelRatio, 1.85, Math.sqrt(2550000 / (w * h)))
    walkRatio = Math.min(stillRatio, 1.26, Math.max(0.68, Math.sqrt(650000 / (w * h))))
    renderer.setPixelRatio(stillRatio)
    renderer.setSize(w, h, false)
    const old = aspect
    aspect = w / h
    const crossedBreakpoint = old < 0.85 !== aspect < 0.85
    if (old && crossedBreakpoint && out) reset()
    else {
      if (!out) fov = aspect < 0.85 ? (mode === 'hall' ? 79 : mode === 'stair' ? 83 : 76) : views[mode].fov
      lens()
    }
  }
  function canMove(x: number, z: number) {
    if (mode === 'balcony') {
      return onGallery(x, z)
    }
    if (Math.abs(x) > 31.32 || Math.abs(z) > 25.45) return false
    return !interior?.blocks.some(
      (b) => x > b[0] - 0.23 && x < b[2] + 0.23 && z > b[1] - 0.23 && z < b[3] + 0.23,
    )
  }
  function nearby(): Place {
    if (mode === 'balcony') return mode
    if (eye.x > 16.7) return 'loan'
    if (eye.x < -16.7) return 'reading'
    if (eye.z > 13.8) return 'foyer'
    if (eye.z < -14.1) return 'cafe'
    if (eye.x < -2.5 && eye.z < -0.85) return 'stair'
    return 'hall'
  }
  function move(dt: number) {
    const key = (a: string, b: string) => Number(held.has(a) || held.has(b))
    walk.set(
      stickX + key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft'),
      0,
      stickY + key('KeyS', 'ArrowDown') - key('KeyW', 'ArrowUp'),
    )
    if (walk.lengthSq() > 0) travel = false
    if (travel) {
      walk.copy(path).sub(eye)
      walk.y = 0
      if (walk.length() < 0.15) {
        travel = false
        walk.set(0, 0, 0)
      } else walk.normalize().multiplyScalar(Math.min(1, eye.distanceTo(path) * 1.7))
    } else walk.clampLength(0, 1).applyAxisAngle(camera.up, look)
    velocity.lerp(walk.multiplyScalar(held.has('ShiftLeft') ? 5.25 : 3.15), 1 - Math.exp(-dt * 17))
    if (velocity.lengthSq() < 0.0002 && !travel) return false
    const x = eye.x + velocity.x * dt,
      z = eye.z + velocity.z * dt
    const oldX = eye.x,
      oldZ = eye.z
    if (canMove(x, eye.z)) eye.x = x
    if (canMove(eye.x, z)) eye.z = z
    if (oldX === eye.x && oldZ === eye.z && dt > 0) {
      travel = false
      velocity.set(0, 0, 0)
    }
    return true
  }
  let skipMirror = false
  function tick(t: number) {
    frame = 0
    // On slower renderers integrate several small steps rather than
    // dropping most of a frame's travel or tunnelling through a turnstile.
    const elapsed = (t - last) / 1000
    const dt = last > 0 && elapsed > 0 ? Math.min(0.22, elapsed) : 0.016
    last = t
    const lerp = 1 - Math.exp(-dt * 25)
    look += (desiredLook - look) * lerp
    pitch += (desiredPitch - pitch) * lerp
    const turning = Math.abs(desiredLook - look) + Math.abs(desiredPitch - pitch) > 0.0001
    let moving = false
    if (!out) {
      const steps = Math.ceil(dt / 0.045)
      for (let n = 0; n < steps; n++) moving = move(dt / steps) || moving
    }
    camera.rotation.set(pitch, look, 0, 'YXZ')
    if (out) {
      camera.position.set(0, 0, orbit).applyQuaternion(camera.quaternion).add(center)
      camera.position.y = Math.max(1.4, camera.position.y)
    } else camera.position.copy(eye)
    if (dirty || turning || moving || first) {
      // Keep text sharp and trade a little 3D resolution for responsiveness
      // during motion. Restore full quality on the first stationary frame.
      const movingCamera = (moving || turning) && !waiting
      const ratio = movingCamera ? walkRatio : stillRatio
      if (Math.abs(renderer.getPixelRatio() - ratio) > 0.001) renderer.setPixelRatio(ratio)
      if (out) renderer.render(outside, camera)
      else if (interior) {
        const ground = interior.ground
        if (!renderer.extensions.has('EXT_color_buffer_float'))
          ground.getRenderTarget().texture.type = T.UnsignedByteType
        // Reuse the world-projected floor reflection between moving frames.
        // Its projection and texture must always be updated together.
        const reflect = ground.onBeforeRender
        if (movingCamera && skipMirror) ground.onBeforeRender = () => {}
        renderer.render(inside, camera)
        ground.onBeforeRender = reflect
        skipMirror = movingCamera && !skipMirror
      }
      dirty = false
      if (waiting) {
        ready()
        waiting = false
      }
      if (!out && (t > nextPos || (!turning && !moving))) {
        nextPos = t + 85
        location(eye.x, eye.z, look, nearby())
      }
      first = false
    }
    if (moving || turning || travel) redraw()
    else last = 0
  }
  function scale(factor: number) {
    if (out) {
      const gate = mode === 'gate'
      orbit = clamp(orbit * factor, gate ? 7 : 90, gate ? 50 : 435)
    } else zoom = clamp(zoom * factor, 0.48, 1.28)
    lens()
  }
  function clearInput() {
    held.clear()
    fingers.clear()
    stickX = stickY = 0
    travel = false
    velocity.set(0, 0, 0)
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0) return
      canvas.setPointerCapture(e.pointerId)
      fingers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
      moved = fingers.size > 1
      downX = e.clientX
      downY = e.clientY
      travel = false
    },
    opts,
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      const point = fingers.get(e.pointerId)
      if (!point) return
      const dx = e.clientX - point.x,
        dy = e.clientY - point.y
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) moved = true
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()]
        const before = a.distanceTo(b)
        point.set(e.clientX, e.clientY)
        scale(before / Math.max(1, a.distanceTo(b)))
      } else {
        const gain = (out ? 0.0042 : 0.0036) * (aspect < 0.85 ? 1.22 : 1)
        desiredLook -= dx * gain
        desiredPitch -= dy * gain
        if (mode === 'gate') desiredLook = clamp(desiredLook, -0.66, 0.66)
        desiredPitch =
          mode === 'gate'
            ? clamp(desiredPitch, -0.45, 0.26)
            : mode === 'aerial'
              ? clamp(desiredPitch, -1.38, 0.09)
              : clamp(desiredPitch, -1.32, 1.5)
        point.set(e.clientX, e.clientY)
        redraw()
      }
    },
    opts,
  )
  function end(e: PointerEvent) {
    if (!fingers.delete(e.pointerId) || fingers.size || out || moved || e.type !== 'pointerup') return
    const rect = canvas.getBoundingClientRect()
    const ray = new T.Raycaster()
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        1 - (2 * (e.clientY - rect.top)) / rect.height,
      ),
      camera,
    )
    if (ray.ray.intersectPlane(new T.Plane(camera.up, mode === 'balcony' ? -5.42 : 0), path)) {
      path.y = eye.y
      if (path.distanceTo(eye) < 18) {
        travel = true
        redraw()
      }
    }
  }
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    canvas.addEventListener(ev, end, opts)
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      scale(Math.exp(clamp(e.deltaY, -200, 200) * 0.0013))
    },
    { ...opts, passive: false },
  )
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || out || document.querySelector('dialog[open]')) return
      if (!navKeys.includes(e.code) && e.code !== 'ShiftLeft') return
      e.preventDefault()
      held.add(e.code)
      redraw()
    },
    opts,
  )
  window.addEventListener('keyup', (e) => held.delete(e.code), opts)
  window.addEventListener('blur', clearInput, opts)
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  return {
    show,
    clearInput,
    stick(x: number, y: number) {
      stickX = x
      stickY = y
      redraw()
    },
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      controls.abort()
      interior?.ground.dispose()
      release(inside)
      release(outside)
      renderer.dispose()
    },
  }
}
