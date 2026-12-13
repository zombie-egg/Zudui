import * as THREE from 'three'

import { canvasTexture, FONT } from './kit'

// 程序生成的插画风贴图：全部用 canvas 现画，不需要额外的图片资源

function rnd(seed: number) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
}

function repeat(t: THREE.Texture, x: number, y: number) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(x, y)
  return t
}

// 像素贴图：小尺寸画布 + 最近邻采样，贴到场景里约 1 个贴图像素对应 1 个屏幕像素
function pix(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const t = canvasTexture(w, h, draw)
  t.magFilter = THREE.NearestFilter
  t.minFilter = THREE.NearestFilter
  t.generateMipmaps = false
  t.anisotropy = 1
  return t
}

function shadeHex(hex: string, k: number) {
  return '#' + new THREE.Color(hex).multiplyScalar(k).getHexString()
}

function dots(c: CanvasRenderingContext2D, r: () => number, n: number, size: number, cols: string[], w: number, h: number) {
  for (let i = 0; i < n; i++) {
    c.fillStyle = cols[Math.floor(r() * cols.length)]
    c.fillRect(Math.floor(r() * w), Math.floor(r() * h), size, size)
  }
}

export function grassTex(rx: number, ry: number) {
  const r = rnd(7)
  return repeat(pix(64, 64, (c) => {
    c.fillStyle = '#a6d46e'
    c.fillRect(0, 0, 64, 64)
    // 深浅草丛色块
    for (let i = 0; i < 10; i++) {
      c.fillStyle = r() > 0.5 ? '#b2db7b' : '#98c862'
      const x = Math.floor(r() * 64)
      const y = Math.floor(r() * 64)
      const w = 4 + Math.floor(r() * 6)
      c.fillRect(x, y, w, 2)
      c.fillRect(x + 1, y - 1, w - 2, 1)
      c.fillRect(x + 1, y + 2, w - 2, 1)
    }
    // 一撮撮小草：“v” 形的两个像素
    for (let i = 0; i < 46; i++) {
      const x = Math.floor(r() * 63)
      const y = Math.floor(r() * 63)
      c.fillStyle = '#86b955'
      c.fillRect(x, y + 1, 1, 1)
      c.fillRect(x + 2, y + 1, 1, 1)
      c.fillRect(x + 1, y, 1, 1)
      c.fillStyle = '#c4e690'
      c.fillRect(x + 1, y - 1, 1, 1)
    }
    // 零星小花
    const petals = ['#fffbef', '#ffd76a', '#f7a8b8']
    for (let i = 0; i < 7; i++) {
      const x = 2 + Math.floor(r() * 60)
      const y = 2 + Math.floor(r() * 60)
      c.fillStyle = petals[i % 3]
      c.fillRect(x - 1, y, 3, 1)
      c.fillRect(x, y - 1, 1, 3)
      c.fillStyle = '#f4a444'
      c.fillRect(x, y, 1, 1)
    }
  }), rx, ry)
}

export function pathTex(rx: number, ry: number) {
  const r = rnd(3)
  return repeat(pix(64, 64, (c) => {
    c.fillStyle = '#d7bb8b'
    c.fillRect(0, 0, 64, 64)
    for (let y = 0; y < 64; y += 16) {
      for (let x = (y / 16) % 2 ? -8 : 0; x < 64; x += 16) {
        const tone = ['#f2dfb8', '#eed8ad', '#f5e4c1'][Math.floor(r() * 3)]
        c.fillStyle = tone
        c.fillRect(x + 1, y + 1, 14, 14)
        c.fillStyle = '#fbeed2'
        c.fillRect(x + 1, y + 1, 14, 1)
        c.fillRect(x + 1, y + 1, 1, 13)
        c.fillStyle = '#e0c69a'
        c.fillRect(x + 1, y + 14, 14, 1)
      }
    }
    dots(c, r, 20, 1, ['#dcc296', '#e6cfa4'], 64, 64)
  }), rx, ry)
}

export function plazaTex(rx: number, ry: number) {
  return repeat(pix(64, 64, (c) => {
    c.fillStyle = '#cfb48a'
    c.fillRect(0, 0, 64, 64)
    const cols = ['#f4e6cb', '#ecdab9', '#f1e1c3', '#e8d3ae']
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      c.fillStyle = cols[(x + y * 3) % 4]
      c.fillRect(x * 16 + 1, y * 16 + 1, 15, 15)
      c.fillStyle = '#fbf1dc'
      c.fillRect(x * 16 + 1, y * 16 + 1, 15, 1)
    }
    // 中间一块暖红色花砖
    c.fillStyle = '#e2a27f'
    c.fillRect(25, 25, 15, 15)
    c.fillStyle = '#eebb98'
    c.fillRect(29, 29, 7, 7)
  }), rx, ry)
}

export function woodTex(rx: number, ry: number, tones = ['#dcae7c', '#d3a26f', '#e1b585', '#cd9a66']) {
  return repeat(pix(64, 64, (c) => {
    const rows = 8
    for (let row = 0; row < rows; row++) {
      const y = row * 8
      let x = -((row * 23) % 32)
      let i = row
      while (x < 64) {
        const len = 22 + ((i * 13) % 18)
        c.fillStyle = tones[i % tones.length]
        c.fillRect(x, y, len, 8)
        c.fillStyle = shadeHex(tones[i % tones.length], 0.8)
        c.fillRect(x, y + 7, len, 1)
        c.fillRect(x + len - 1, y, 1, 8)
        c.fillStyle = shadeHex(tones[i % tones.length], 0.9)
        c.fillRect(x + 4 + (i % 5), y + 3, 6, 1)
        x += len
        i++
      }
    }
  }), rx, ry)
}

export function checkerTex(a: string, b: string, n: number) {
  return canvasTexture(512, 512, (c) => {
    const s = 512 / n
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      c.fillStyle = (x + y) % 2 ? a : b
      c.fillRect(x * s, y * s, s, s)
    }
    c.strokeStyle = '#00000014'
    c.lineWidth = 2
    for (let i = 0; i <= n; i++) {
      c.beginPath(); c.moveTo(i * s, 0); c.lineTo(i * s, 512); c.stroke()
      c.beginPath(); c.moveTo(0, i * s); c.lineTo(512, i * s); c.stroke()
    }
  })
}

export function courtTex() {
  return canvasTexture(1024, 1024, (c) => {
    const tones = ['#e8b77e', '#e2ae74', '#edc08a']
    for (let x = 0; x < 1024; x += 48) {
      c.fillStyle = tones[(x / 48) % 3]
      c.fillRect(x, 0, 48, 1024)
    }
    c.strokeStyle = '#fbfaf6'
    c.lineWidth = 10
    c.strokeRect(50, 50, 924, 924)
    c.beginPath(); c.moveTo(50, 560); c.lineTo(974, 560); c.stroke()
    c.beginPath(); c.arc(512, 560, 120, 0, Math.PI * 2); c.stroke()
    // 篮球场禁区在画布上方，也就是场景里的后方
    c.fillStyle = '#d9735c'
    c.fillRect(392, 50, 240, 280)
    c.strokeRect(392, 50, 240, 280)
    c.beginPath(); c.arc(512, 330, 120, 0, Math.PI); c.stroke()
    c.beginPath(); c.arc(512, 50, 400, 0, Math.PI); c.stroke()
    // 足球门前的小禁区
    c.strokeRect(50, 620, 160, 280)
  })
}

export function asphaltTex() {
  return canvasTexture(1024, 1024, (c) => {
    c.fillStyle = '#7b808a'
    c.fillRect(0, 0, 1024, 1024)
    const r = rnd(11)
    for (let i = 0; i < 1400; i++) {
      c.fillStyle = r() > 0.5 ? '#8a8f99' : '#6f747e'
      c.fillRect(r() * 1024, r() * 1024, 3, 3)
    }
    c.strokeStyle = '#fbfaf6'
    c.lineWidth = 9
    // 后排四个车位
    for (let i = 0; i <= 4; i++) {
      const x = 120 + i * 150
      c.beginPath(); c.moveTo(x, 40); c.lineTo(x, 380); c.stroke()
    }
    c.beginPath(); c.moveTo(120, 380); c.lineTo(720, 380); c.stroke()
    c.strokeStyle = '#f5d66c'
    c.setLineDash([40, 30])
    c.beginPath(); c.moveTo(40, 620); c.lineTo(1000, 620); c.stroke()
    c.setLineDash([])
    c.fillStyle = '#fbfaf6'
    c.font = `900 120px ${FONT}`
    c.textAlign = 'center'
    c.fillText('P', 870, 260)
  })
}

export function darkGridTex() {
  return canvasTexture(512, 512, (c) => {
    c.fillStyle = '#2f2946'
    c.fillRect(0, 0, 512, 512)
    c.strokeStyle = '#4f4378'
    c.lineWidth = 3
    for (let i = 0; i <= 8; i++) {
      c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, 512); c.stroke()
      c.beginPath(); c.moveTo(0, i * 64); c.lineTo(512, i * 64); c.stroke()
    }
    c.fillStyle = '#ff7bc8'
    for (let i = 0; i < 16; i++) c.fillRect(((i * 197) % 8) * 64 - 3, ((i * 131) % 8) * 64 - 3, 6, 6)
  })
}

export function carpetTex(base: string, edge: string) {
  return canvasTexture(1024, 1024, (c) => {
    c.fillStyle = base
    c.fillRect(0, 0, 1024, 1024)
    c.strokeStyle = edge
    c.lineWidth = 18
    c.strokeRect(40, 40, 944, 944)
    c.lineWidth = 6
    c.strokeRect(80, 80, 864, 864)
    c.fillStyle = edge + '55'
    for (let y = 140; y < 900; y += 90) for (let x = 140; x < 900; x += 90) {
      c.beginPath()
      c.moveTo(x, y - 14); c.lineTo(x + 14, y); c.lineTo(x, y + 14); c.lineTo(x - 14, y)
      c.fill()
    }
  })
}

export function brickTex(rx: number, ry: number, base = '#c8694f') {
  const r = rnd(5)
  return repeat(pix(32, 32, (c) => {
    c.fillStyle = '#ecd8bf'
    c.fillRect(0, 0, 32, 32)
    const tones = [base, shadeHex(base, 0.92), shadeHex(base, 1.06), shadeHex(base, 0.86)]
    for (let row = 0; row < 4; row++) {
      for (let col = -1; col < 3; col++) {
        const x = col * 16 + (row % 2 ? 8 : 0)
        c.fillStyle = tones[Math.floor(r() * 4)]
        c.fillRect(x + 1, row * 8 + 1, 15, 7)
        c.fillStyle = shadeHex(base, 1.14)
        c.fillRect(x + 1, row * 8 + 1, 15, 1)
      }
    }
  }), rx, ry)
}

export function stripeTex(a: string, b: string) {
  return canvasTexture(256, 64, (c) => {
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? a : b
      c.fillRect(i * 32, 0, 32, 64)
    }
    c.fillStyle = '#ffffff55'
    c.fillRect(0, 54, 256, 10)
  })
}

export function worldMapTex() {
  return canvasTexture(1024, 420, (c) => {
    c.fillStyle = '#bfe0f2'
    c.beginPath(); c.roundRect(0, 0, 1024, 420, 24); c.fill()
    c.fillStyle = '#9fd27a'
    const blob = (pts: [number, number][]) => {
      c.beginPath()
      c.moveTo(pts[0][0], pts[0][1])
      for (let i = 1; i < pts.length; i++) {
        const [x, y] = pts[i]
        const [px, py] = pts[i - 1]
        c.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2)
      }
      c.closePath()
      c.fill()
    }
    blob([[120, 90], [260, 70], [330, 140], [260, 210], [220, 300], [170, 250], [110, 170]])
    blob([[250, 260], [320, 280], [300, 380], [250, 360]])
    blob([[470, 80], [560, 70], [580, 150], [520, 180], [470, 140]])
    blob([[500, 190], [590, 200], [600, 310], [540, 360], [500, 280]])
    blob([[600, 70], [860, 80], [900, 180], [780, 230], [650, 200], [610, 140]])
    blob([[800, 280], [900, 290], [910, 360], [820, 360]])
    c.strokeStyle = '#ffffff99'
    c.lineWidth = 3
    for (let y = 60; y < 420; y += 80) { c.beginPath(); c.moveTo(0, y); c.lineTo(1024, y); c.stroke() }
    for (let x = 80; x < 1024; x += 120) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 420); c.stroke() }
    c.fillStyle = '#e0565f'
    c.beginPath(); c.arc(760, 175, 12, 0, Math.PI * 2); c.fill()
  })
}

export function whiteboardTex() {
  return canvasTexture(1024, 400, (c) => {
    c.fillStyle = '#fbfaf6'
    c.fillRect(0, 0, 1024, 400)
    c.textAlign = 'left'
    c.fillStyle = '#dc5a64'
    c.font = `900 78px ${FONT}`
    c.fillText('考研倒计时  23 天', 50, 110)
    c.fillStyle = '#314370'
    c.font = `700 44px ${FONT}`
    c.fillText('∫ f(x)dx = F(b) − F(a)', 60, 200)
    c.fillText('lim (1+1/n)ⁿ = e', 60, 270)
    c.fillStyle = '#33634e'
    c.fillText('英语作文 · 政治大题 · 专业课', 60, 345)
    c.fillStyle = '#f4a56b'
    c.font = `900 96px ${FONT}`
    c.fillText('上岸!', 760, 250)
  })
}

export function departuresTex() {
  return canvasTexture(768, 420, (c) => {
    c.fillStyle = '#223049'
    c.beginPath(); c.roundRect(0, 0, 768, 420, 26); c.fill()
    c.fillStyle = '#f5d66c'
    c.font = `900 56px ${FONT}`
    c.textAlign = 'left'
    c.fillText('出发 DEPARTURES', 40, 80)
    const rows = [['三亚', '14:20', '准点'], ['海口', '15:05', '检票中'], ['广州', '17:40', '准点'], ['东京', '18:30', '准点']]
    c.font = `700 44px ${FONT}`
    rows.forEach(([a, b, s], i) => {
      const y = 160 + i * 66
      c.fillStyle = '#fbfaf6'
      c.fillText(a, 40, y)
      c.fillText(b, 300, y)
      c.fillStyle = s === '检票中' ? '#97d1ad' : '#8cbce8'
      c.fillText(s, 520, y)
    })
  })
}

export function screenTex() {
  return canvasTexture(1024, 420, (c) => {
    const g = c.createLinearGradient(0, 0, 1024, 420)
    g.addColorStop(0, '#5b3fd1')
    g.addColorStop(1, '#ff5fa8')
    c.fillStyle = g
    c.fillRect(0, 0, 1024, 420)
    c.fillStyle = '#ffffff22'
    for (let i = 0; i < 12; i++) c.fillRect(0, i * 36, 1024, 4)
    c.textAlign = 'center'
    c.fillStyle = '#ffffff'
    c.font = `900 110px ${FONT}`
    c.fillText('LIAN E-SPORTS', 512, 190)
    c.font = `800 60px ${FONT}`
    c.fillStyle = '#ffe680'
    c.fillText('今晚 8 点 · 开黑组队', 512, 300)
  })
}

export function monitorTex(seed: number) {
  const cols = [['#2b6fd6', '#6fe0ff'], ['#7b3fd1', '#ff8ad0'], ['#1f9d74', '#c6ff7a']][seed % 3]
  return canvasTexture(128, 80, (c) => {
    const g = c.createLinearGradient(0, 0, 128, 80)
    g.addColorStop(0, cols[0])
    g.addColorStop(1, cols[1])
    c.fillStyle = g
    c.fillRect(0, 0, 128, 80)
    c.fillStyle = '#ffffffaa'
    c.fillRect(10, 56, 60, 8)
    c.fillRect(10, 14, 30, 30)
  })
}

export function petalTex() {
  return pix(4, 4, (c) => {
    c.fillStyle = '#f5a9bf'
    c.fillRect(1, 0, 2, 4)
    c.fillRect(0, 1, 4, 2)
    c.fillStyle = '#ffe3ea'
    c.fillRect(1, 1, 1, 1)
  })
}
