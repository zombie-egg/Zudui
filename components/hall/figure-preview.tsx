'use client'

import { useEffect, useRef } from 'react'

import type { Figure } from '@/lib/figure'

// 形象预览：小舞台 + 缓慢自转，可以用手指左右拖动旋转
export function FigurePreview({ figure, className }: { figure: Figure | null; className?: string }) {
  const host = useRef<HTMLDivElement>(null)
  const api = useRef<{ set: (f: Figure | null) => void } | null>(null)
  const latest = useRef(figure)

  useEffect(() => {
    let alive = true
    let cleanup = () => {}
    ;(async () => {
      const THREE = await import('three')
      const { buildCharacter, toon } = await import('./character')
      const { PixelPass } = await import('./pixel')
      const el = host.current
      if (!alive || !el) return
      // 与大厅同一套像素画渲染：低分辨率画面 + 深度描边 + 色阶量化，再整数倍放大
      const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true })
      renderer.setPixelRatio(1)
      renderer.setClearColor(0x000000, 0)
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.NoToneMapping
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.BasicShadowMap
      renderer.domElement.style.imageRendering = 'pixelated'
      el.appendChild(renderer.domElement)
      const pixel = new PixelPass({ edge: 0.08, levels: 24, ink: '#3b2a2e' })
      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
      camera.position.set(0, 1.35, 4.9)
      camera.lookAt(0, 0.86, 0)
      scene.add(new THREE.HemisphereLight('#fff3dc', '#c9b98a', 1.55))
      const key = new THREE.DirectionalLight('#ffd9a8', 2.4)
      key.position.set(2, 4, 3)
      key.castShadow = true
      key.shadow.mapSize.set(1024, 1024)
      scene.add(key)
      const rim = new THREE.DirectionalLight('#cfe6ff', 0.8)
      rim.position.set(-3, 2, -2)
      scene.add(rim)
      const stageGeo = new THREE.CylinderGeometry(0.75, 0.82, 0.12, 20)
      const stage = new THREE.Mesh(stageGeo, toon('#f6dfc0'))
      stage.position.y = -0.06
      stage.receiveShadow = true
      scene.add(stage)
      const ringGeo = new THREE.TorusGeometry(0.76, 0.03, 6, 24)
      const ring = new THREE.Mesh(ringGeo, toon('#8fc9a8'))
      ring.rotation.x = Math.PI / 2
      ring.position.y = 0.0
      scene.add(ring)

      const turn = new THREE.Group()
      scene.add(turn)
      let char = buildCharacter(latest.current)
      turn.add(char.root)
      api.current = {
        set(f) {
          char.root.removeFromParent()
          char.dispose()
          char = buildCharacter(f)
          turn.add(char.root)
        },
      }

      const resize = () => {
        const w = el.clientWidth
        const h = el.clientHeight
        if (!w || !h) return
        // 小预览约 3 倍、大舞台约 4 倍放大，人物在画面里大约 70–110 像素高
        const scale = Math.max(2, Math.round(h / 130))
        const pw = Math.ceil(w / scale)
        const ph = Math.ceil(h / scale)
        renderer.setSize(pw, ph, false)
        renderer.domElement.style.width = `${pw * scale}px`
        renderer.domElement.style.height = `${ph * scale}px`
        pixel.setSize(pw, ph)
        camera.aspect = pw / ph
        camera.updateProjectionMatrix()
      }
      const ro = new ResizeObserver(resize)
      ro.observe(el)
      resize()

      let drag: { x: number; rot: number } | null = null
      let idle = 0
      const down = (e: PointerEvent) => {
        drag = { x: e.clientX, rot: turn.rotation.y }
        el.setPointerCapture(e.pointerId)
      }
      const move = (e: PointerEvent) => {
        if (drag) turn.rotation.y = drag.rot + (e.clientX - drag.x) * 0.012
      }
      const up = () => {
        drag = null
        idle = 0
      }
      el.addEventListener('pointerdown', down)
      el.addEventListener('pointermove', move)
      el.addEventListener('pointerup', up)
      el.addEventListener('pointercancel', up)

      const clock = new THREE.Timer()
      let raf = 0
      const loop = () => {
        raf = requestAnimationFrame(loop)
        clock.update()
        const dt = clock.getDelta()
        idle += dt
        if (!drag && idle > 1.2) turn.rotation.y += dt * 0.6
        char.animate(clock.getElapsed(), 0)
        pixel.render(renderer, scene, camera)
      }
      loop()

      cleanup = () => {
        cancelAnimationFrame(raf)
        ro.disconnect()
        el.removeEventListener('pointerdown', down)
        el.removeEventListener('pointermove', move)
        el.removeEventListener('pointerup', up)
        el.removeEventListener('pointercancel', up)
        char.dispose()
        stageGeo.dispose()
        ringGeo.dispose()
        pixel.dispose()
        renderer.dispose()
        renderer.domElement.remove()
        api.current = null
      }
    })()
    return () => {
      alive = false
      cleanup()
    }
  }, [])

  const key = figure ? JSON.stringify(figure) : 'gray'
  useEffect(() => {
    latest.current = figure
    api.current?.set(figure)
    // 只在形象内容变化时重建模型
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return <div ref={host} className={className ?? 'figure-preview'} role='img' aria-label={figure ? '我的形象预览' : '小灰人形象预览'} />
}
