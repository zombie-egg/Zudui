import * as THREE from 'three'
import { canvasTexture } from './kit'
import {
  ball, block, board, box, cyl, flat, glow, grp, put, rbox, round, textTex, texMat, type Ctx,
} from './world-kit'
import { roomShell } from './world-rooms-a'
import { checkerTex, darkGridTex } from './world-textures'

function sign(title: string, sub: string, color: string) {
  return { title, sub, bg: '#1b294e', fg: color }
}

export function pool(c: Ctx) {
  roomShell(c, {
    floor: texMat(c, checkerTex('#ddfaff', '#c1e7f5', 16)), wall: '#84c5dd', trim: '#efffff',
    windows: 'both', sign: sign('游泳馆', 'AQUA · 自由泳', '#a8fbff'),
  })
  const water = canvasTexture(768, 512, g => {
    g.fillStyle = '#29bde3'
    g.fillRect(0, 0, 768, 512)
    for (let i = 0; i < 650; i++) {
      g.fillStyle = i % 2 ? '#bbfbff6a' : '#0082db4a'
      g.fillRect((i * 397) % 768, (i * 113 + i * i) % 512, 12 + i % 28, 3)
    }
    for (let i = 0; i < 4; i++) {
      g.fillStyle = '#0676b7'
      g.fillRect(40, 60 + i * 128, 688, 8)
      for (const x of [40, 720]) g.fillRect(x, 40 + i * 128, 8, 48)
    }
  })
  const m = texMat(c, water, true)
  c.tickers.push(t => { water.offset.x = Math.sin(t * 1.3) * 0.009 })
  box(c, 12.5, .17, 9.5, '#faffff', 0, .12, -1)
  flat(c, 12, 9, m, 0, .22, -1)
  block(c, 0, -1, 12.4, 9.4)
  for (let i = 0; i <= 4; i++) {
    const z = -5.5 + i * 2.25
    for (let j = 0; j < 24; j++) {
      const color = j % 2 ? '#ffffff' : j < 4 || j >= 20 ? '#ff603c' : '#ffe23a'
      cyl(c, .085, .085, .5, color, j * .5 - 5.75, .26, z, 8).rotation.z = Math.PI / 2
    }
    if (i === 4) break
    box(c, .48, .55, .5, '#e9f9ff', -6.65, .36, z + 1.12)
    box(c, .85, .12, .8, '#1967c7', -6.55, .69, z + 1.12)
    block(c, -6.6, z + 1.12, .8, .8)
  }
  for (const x of [-4.6, 4.6]) {
    put(c, new THREE.TorusGeometry(.55, .15, 8, 24), '#ff7040', x, 1.5, -7.56)
    for (const s of [-1, 1]) box(c, .21, .34, .3, '#ffffff', x + s * .55, 1.5, -7.56)
  }
}

export function track(c: Ctx) {
  const tex = canvasTexture(1024, 768, g => {
    g.fillStyle = '#5fb684'
    g.fillRect(0, 0, 1024, 768)
    for (let i = 0; i <= 5; i++) {
      const k = 12 + i * 33
      g.beginPath()
      g.roundRect(k, k, 1024 - k * 2, 768 - k * 2, 384 - k)
      g.fillStyle = i === 5 ? '#72c864' : '#237cde'
      g.fill()
      g.strokeStyle = '#effffb'
      g.lineWidth = 4
      g.stroke()
    }
    g.strokeRect(270, 265, 484, 238)
    g.strokeRect(270, 332, 70, 104)
    g.strokeRect(684, 332, 70, 104)
    g.strokeRect(511, 265, 2, 238)
    g.beginPath()
    g.arc(512, 384, 55, 0, 2 * Math.PI)
    g.stroke()
  })
  flat(c, 16, 13, texMat(c, tex), 0, .075, .65)
  for (const x of [-3.8, 3.8]) {
    for (const z of [-.18, 1.48]) box(c, .09, 1, .09, '#ffffff', x, .53, z)
    box(c, .09, .09, 1.75, '#ffffff', x, 1.04, .65)
    block(c, x, .65, .12, 1.75)
  }
  for (let i = 0; i < 3; i++) {
    box(c, 12, .45 * (i + 1), .69, i === 1 ? '#ffffff' : '#88ceff', 0, .225 * (i + 1), -5.97 - i * .69)
  }
  block(c, 0, -6.65, 12, 2.1)
  board(c, textTex([{ text: '滨海体育场    0 : 0', size: 60, color: '#ffffff', y: 72 }], 640, 140, '#1151ae'), 5, 1, 0, 2.1, -7.2)
}

export function training(c: Ctx) {
  roomShell(c, { floor: texMat(c, checkerTex('#304564', '#334c6f', 12)), wall: '#155083', trim: '#69ffda',
    windows: 'left', sign: sign('北京体育大学', '训练 · 力量与耐力', '#69ffda') })
  for (const x of [-5, -1, 3]) {
    for (const side of [-1, 1]) {
      box(c, .14, 2.45, .16, '#c9dfec', x + side, 1.23, -4.1)
      for (const [i, color] of ['#ff5a42', '#f8bf32', '#3895ff'].entries()) {
        cyl(c, .43 - i * .06, .43 - i * .06, .18, color, x + side * (1.13 + .2 * i), 1.7, -4.1).rotation.z = Math.PI / 2
      }
    }
    box(c, 3.65, .09, .09, '#eff9ff', x, 1.7, -4.1)
    rbox(c, .68, .48, 2.1, .12, '#2abdc3', x, .36, -3.25)
    block(c, x, -3.35, 3, 2.45)
    for (let i = 0; i < 2; i++) {
      const dx = x - .6 + 1.55 * i
      rbox(c, 1.2, .04, 2.5, .08, i ? '#55c0dc' : '#98ede0', dx, .12, .8)
    }
  }
}

function setStudio(c: Ctx, media: boolean) {
  const accent = media ? '#63edff' : '#ffc859'
  const glowMat = glow(c, accent)
  roomShell(c, { floor: texMat(c, darkGridTex()), wall: '#211d44', trim: '#a88dff',
    sign: sign(media ? '中国传媒大学' : '学生会堂', media ? 'STUDIO · 拍摄中' : 'LIVE · 排练中', accent) })
  box(c, 12, .18, 5, '#352b63', 0, .15, -4.8)
  box(c, 12, .09, .08, glowMat, 0, .2, -2.28)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      box(c, .19, 3.4 - j * .35, .2, glow(c, j % 2 ? '#ef7dff' : accent), (6 - j * .44) * s, 1.9, -7.38)
    }
    box(c, 1.2, 2.3, .9, '#121632', s * 5.4, 1.34, -3.2)
    for (const y of [.8, 1.84]) cyl(c, .42, .42, .12, glowMat, s * 5.4, y, -2.71).rotation.x = Math.PI / 2
    block(c, s * 5.4, -3.2, 1.2, .9)
  }
  board(c, textTex([{ text: media ? 'REC  ●   01' : '♫   LI’AN LIVE', size: 100, y: 136, color: accent }], 850, 260, '#311e69'), 6, 2, 0, 1.55, -7.55, 0, '#b7b1ff', undefined, true)
  for (const side of [-1, 1]) {
    const x = side * (media ? 2.65 : 1.55)
    const z = media ? 1 : -3.8
    const g = grp(c, x, z, side * .42)
    cyl(c, .045, .055, 1.6, '#161931', 0, .95, 0, 8, g)
    for (let i = 0; i < 3; i++) {
      const leg = grp(c, 0, 0, i * 2.094, g)
      cyl(c, .035, .05, 1.04, '#6d8aaa', .25, .57, 0, 8, leg).rotation.z = .56
    }
    if (media) {
      box(c, .7, .58, 1, '#151c33', 0, 1.76, 0, g)
      cyl(c, .24, .33, .46, '#233053', 0, 1.75, -.68, 16, g).rotation.x = Math.PI / 2
      for (const a of [-.3, .3]) cyl(c, .34, .34, .3, '#485577', 0, 2.25, a, 16, g).rotation.z = Math.PI / 2
      ball(c, .062, glow(c, '#ff4266'), .1, 1.84, .52, g)
    } else {
      cyl(c, .095, .08, .52, '#a6aace', 0, 1.74, .12, 10, g).rotation.x = 1.25
      ball(c, .16, '#ffd078', 0, 1.83, .37, g)
    }
    round(c, x, z, .58)
  }
}

export const studio = (c: Ctx) => setStudio(c, true)
export const stage = (c: Ctx) => setStudio(c, false)

function science(c: Ctx, satellite: boolean) {
  const accent = satellite ? '#ffc64a' : '#53fff6'
  const light = glow(c, accent)
  roomShell(c, { floor: texMat(c, darkGridTex()), wall: '#123450', trim: accent, windows: 'both',
    sign: sign(satellite ? '电子科技大学' : '公共实验楼', satellite ? 'ORBIT · 卫星工坊' : 'LAB · 全息实验台', accent) })
  for (let j = 0; j < 3; j++) cyl(c, 2.2 - .26 * j, 2.25 - .26 * j, .26, j === 1 ? light : '#274977', 0, .23 + j * .25, -2, 32)
  round(c, 0, -2, 2.3)
  const orbit = grp(c, 0, -2)
  orbit.userData.dynamic = true
  const lattice = new THREE.MeshBasicMaterial({ color: satellite ? '#5b9fff' : '#966eff', wireframe: true })
  c.mats.push(lattice)
  ball(c, .78, lattice, 0, 0, 0, orbit)
  for (let i = 0; i < 3; i++) {
    const ring = put(c, new THREE.TorusGeometry(1.52, .034, 6, 64), light, 0, 0, 0, orbit)
    ring.rotation.set(.55, i * Math.PI / 3, 0)
    ball(c, .135, light, 0, 1.52, 0, ring)
  }
  c.tickers.push(t => { orbit.position.y = 2.65 + Math.sin(t * 1.5) * .18; orbit.rotation.y = t * .62 })
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? 5.45 : -5.45
    const z = i < 2 ? -4.5 : 1.2
    box(c, 2.45, .92, 1.32, '#1d3153', x, .58, z)
    box(c, 2.54, .08, 1.42, light, x, 1.08, z)
    block(c, x, z, 2.5, 1.42)
    if (satellite) {
      box(c, .64, .64, .64, '#ffe499', x, 1.6, z)
      for (const s of [-1, 1]) box(c, .86, .08, .58, '#345fe1', x + s * .76, 1.6, z).rotation.x = .4
    } else {
      for (let j = 0; j < 4; j++) cyl(c, .12, .15, .46 + .18 * j, glow(c, j % 2 ? '#57eab9' : '#fd78be'), x - .76 + j * .48, 1.36 + j * .09, z)
    }
  }
}

export const lab = (c: Ctx) => science(c, false)
export const maker = (c: Ctx) => science(c, true)
