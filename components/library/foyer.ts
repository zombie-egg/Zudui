import type { Kit } from './kit'

export const foyerView = { eye: [0, 1.65, 24.6], target: [0, 1.6, 14], fov: 70 } as const

const white = '#fffaf3',
  silver = '#c3c8c8',
  graphite = '#222e36'

// Bright coastal daylight behind the glazed entrance. The panel faces inward
// and is independent of the much larger exterior scene.
function entrance(k: Kit) {
  k.panel(0, 2.3, 26.03, 30.08, 4.66, Math.PI, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#cbeafb')
    sky.addColorStop(0.57, '#fffefa')
    sky.addColorStop(0.71, '#f8f6e1')
    sky.addColorStop(1, '#e6dfd1')
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 80; i++) {
      const x = (i * 97) % w,
        y = h * (0.59 + Math.sin(i * 2.6) * 0.027)
      c.fillStyle = ['#c7dca4', '#a6c9a3', '#d7e6bb', '#bed7ac'][i % 4]
      c.beginPath()
      c.ellipse(x, y, 12, 5 + (i % 6), 0, 0, Math.PI * 2)
      c.fill()
    }
    for (let i = 0; i < 11; i++) {
      const x = 20 + i * 72,
        y = h * (0.29 + 0.07 * Math.sin(i))
      c.strokeStyle = '#c5c6a2'
      c.lineWidth = 2.6
      c.beginPath()
      c.moveTo(x - 2, h * 0.69)
      c.lineTo(x, y)
      c.stroke()
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6
        c.strokeStyle = j % 2 ? '#99bf9e' : '#aecda3'
        c.beginPath()
        c.moveTo(x, y)
        c.quadraticCurveTo(x + 17 * Math.sin(a), y - 14, x + 24 * Math.sin(a), y + 2 + 10 * Math.cos(a))
        c.stroke()
      }
    }
    c.fillStyle = '#fffdf6'
    c.fillRect(0, h * 0.69, w, 3)
    for (let i = 0; i < 8; i++) {
      c.fillStyle = '#f8f6eb'
      c.fillRect(0, h * 0.7 + i * i, w, 1)
    }
  })
  for (let i = -10; i <= 10; i++) {
    const x = i * 1.5
    if (Math.abs(i) > 1) {
      k.box(x, 2.3, 25.91, 0.085, 4.6, 0.14, graphite)
      k.box(x, 2.3, 25.824, 0.044, 4.6, 0.03, silver)
    } else {
      k.box(x, 3.72, 25.9, 0.077, 1.76, 0.15, graphite)
    }
  }
  for (const y of [2.83, 4.11]) k.box(0, y, 25.86, 30, 0.106, 0.19, white)
  k.box(0, 2.93, 25.75, 5.63, 0.22, 0.27, white)
  for (const side of [-1, 1]) {
    k.box(side * 8.92, 0.09, 25.89, 12.16, 0.18, 0.22, white)
    k.box(side * 8.92, 1.51, 25.96, 12.16, 2.62, 0.018, 'glass')
    k.box(side * 2.82, 1.415, 25.73, 0.145, 2.83, 0.27, white)
    // Both inner sliding leaves are parked, leaving a 2.2 m opening.
    for (const x of [1.16, 2.54]) k.box(x * side, 1.39, 25.59, 0.12, 2.78, 0.13, white)
    for (const y of [0.08, 2.71]) k.box(1.85 * side, y, 25.59, 1.38, 0.13, 0.13, white)
    k.box(side * 1.85, 1.39, 25.61, 1.28, 2.51, 0.023, 'glass')
    k.rod(side * 1.33, 0.72, 25.48, side * 1.33, 1.59, 25.48, 0.024, 'steel')
    for (const y of [0.77, 1.55]) k.rod(side * 1.33, y, 25.48, side * 1.33, y, 25.6, 0.019, 'steel')
    k.plant(4.6 * side, 25.05, 1.85)
  }
  k.box(0, 0.012, 25.18, 4.5, 0.024, 1.45, '#4e5656')
  for (let i = 0; i < 15; i++) k.box(0, 0.025, 24.52 + i * 0.092, 4.36, 0.003, 0.028, '#68706f')
}

function reader(k: Kit, x: number) {
  const z = 20
  k.block(x, z, 0.24, 1.83)
  k.shadow(x, z, 0.84, 2.69, 0.5)
  k.box(x, 0.048, z, 0.247, 0.096, 1.76, graphite)
  k.box(x, 0.52, z, 0.22, 0.93, 1.55, 'steel')
  k.box(x, 0.994, z, 0.23, 0.054, 1.57, graphite)
  for (const side of [-1, 1]) {
    k.cyl(x, 0.524, z + 0.775 * side, 0.11, 0.11, 0.94, 'steel')
    k.cyl(x, 0.994, z + 0.775 * side, 0.116, 0.116, 0.055, graphite)
    k.box(x + side * 0.116, 0.54, z, 0.012, 0.77, 1.2, '#879392')
    k.box(x + side * 0.126, 0.53, z, 0.012, 0.71, 1.14, silver)
    // Folded transparent swing arms keep every lane open in walkthrough mode.
    const u = x + side * 0.158
    k.box(u, 0.56, z - 0.3, 0.019, 0.47, 0.68, 'glass')
    for (const y of [0.325, 0.795]) k.rod(u, y, z - 0.64, u, y, z + 0.04, 0.012, 'steel')
    for (const v of [z - 0.64, z + 0.04]) k.rod(u, 0.325, v, u, 0.795, v, 0.012, 'steel')
  }
  k.box(x, 0.928, z + 0.888, 0.12, 0.033, 0.018, '#62d5bf')
  // A forward arrow on the reader's stainless steel end cap.
  for (const side of [-1, 1]) {
    k.rod(x, 0.711, z + 0.891, x + side * 0.052, 0.655, z + 0.891, 0.012, '#277e6a')
  }
  k.rod(x, 0.588, z + 0.891, x, 0.702, z + 0.891, 0.011, '#277e6a')
  k.cyl(x, 1.169, z + 0.55, 0.029, 0.029, 0.335, 'steel')
  k.box(x, 1.379, z + 0.55, 0.198, 0.32, 0.065, graphite)
  k.box(x, 1.363, z + 0.587, 0.155, 0.242, 0.012, '#6abbc6')
  k.box(x, 1.363, z + 0.595, 0.112, 0.12, 0.005, 'light')
  k.box(x, 1.352, z + 0.6, 0.081, 0.053, 0.005, '#166675')
  k.box(x, 1.364, z + 0.604, 0.08, 0.009, 0.005, white)
  k.ball(x, 1.507, z + 0.586, 0.013, 0.013, 0.008, '#95a9ad')
  // Rounded security antenna on the far end of the pedestal.
  const rear = z - 0.71,
    front = z + 0.08
  for (const v of [rear, front]) {
    k.rod(x, 1.02, v, x, 1.83, v, 0.02, silver)
    k.rod(x, 1.02, v, x, 1.16, v, 0.029, graphite)
    const dir = v === rear ? 1 : -1
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 8,
        b = ((i + 1) * Math.PI) / 8
      k.rod(
        x,
        1.83 + Math.sin(a) * 0.1,
        v + dir * (1 - Math.cos(a)) * 0.1,
        x,
        1.83 + Math.sin(b) * 0.1,
        v + dir * (1 - Math.cos(b)) * 0.1,
        0.02,
        silver,
      )
    }
  }
  k.rod(x, 1.93, rear + 0.1, x, 1.93, front - 0.1, 0.02, silver)
  k.rod(x, 1.31, rear, x, 1.31, front, 0.014, silver)
  k.box(x, 1.47, (rear + front) / 2, 0.013, 0.855, front - rear, 'glass')
}

function overhead(k: Kit) {
  for (const side of [-1, 1]) {
    const x = 4 * side
    k.shadow(x, 15, 2.48, 2.48, 0.5)
    k.cyl(x, 2.3, 15, 0.68, 0.68, 4.6, '#b0b1ad', 40)
    k.cyl(x, 0.077, 15, 0.696, 0.696, 0.154, 'steel', 40)
    k.cyl(x, 4.54, 15, 0.703, 0.703, 0.108, silver, 40)
    k.block(x, 15, 1.35, 1.35)
    k.rod(side * 1.11, 3.87, 16.1, side * 1.11, 4.59, 16.1, 0.014, 'steel')
    for (const u of [5.98, 12.62]) {
      k.box(side * u, 4.551, 19.5, 0.19, 0.059, 12.92, '#c9bfb4')
      k.box(side * u, 4.513, 19.5, 0.081, 0.022, 12.9, 'light')
    }
    for (const u of [2.23, 8.4, 14.08]) {
      for (const z of [14, 16.6, 19.18, 21.82, 24.56]) {
        k.cyl(side * u, 4.573, z, 0.103, 0.103, 0.052, '#b3ada0')
        k.cyl(side * u, 4.544, z, 0.081, 0.081, 0.013, 'light')
      }
    }
    for (const z of [15.5, 20, 24]) {
      k.box(side * 10.7, 4.579, z, 0.34, 0.031, 1.77, '#beb9ae')
      for (let j = 0; j < 4; j++)
        k.box(side * 10.7 - 0.103 + j * 0.068, 4.56, z, 0.032, 0.013, 1.65, '#686665')
    }
  }
  // Continuous recessed oval cove above the lanes.
  for (let i = 0; i < 64; i++) {
    const a = (i * Math.PI) / 32,
      b = ((i + 1) * Math.PI) / 32
    for (const [y, radius, mat] of [
      [4.538, 0.062, '#d1c7b7'],
      [4.478, 0.044, 'light'],
    ] as const) {
      k.rod(
        5.84 * Math.cos(a),
        y,
        19.37 + 3.46 * Math.sin(a),
        5.84 * Math.cos(b),
        y,
        19.37 + 3.46 * Math.sin(b),
        radius,
        mat,
      )
    }
  }
  k.box(0, 3.673, 16.1, 3.32, 0.596, 0.102, 'wood')
  k.panel(0, 3.673, 16.154, 3.3, 0.59, 0, (c, w, h) => {
    const wood = c.createLinearGradient(0, 0, 0, h)
    wood.addColorStop(0, '#f5d6a7')
    wood.addColorStop(1, '#e8ad76')
    c.fillStyle = wood
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#ad3836'
    c.beginPath()
    c.ellipse(w / 2, 39, 48, 36, 0, 0, Math.PI * 2)
    c.fill()
    c.textAlign = 'center'
    c.fillStyle = '#fff8e3'
    c.font = 'bold 29px "Microsoft YaHei", sans-serif'
    c.fillText('导览', w / 2, 48)
    c.fillStyle = '#50331d'
    c.font = 'bold 34px "Microsoft YaHei", sans-serif'
    c.fillText('←  报刊阅览区', w * 0.2, 66)
    c.fillText('自助借还区  →', w * 0.8, 66)
    c.font = 'bold 25px "Microsoft YaHei", sans-serif'
    c.fillText('中庭服务台  ↑', w / 2, 113)
  })
}

function displays(k: Kit) {
  for (const side of [-1, 1]) {
    // Display racks along each side aisle. Portray each exhibition as a
    // single printed panel rather than separate text textures per paragraph.
    const z = 15.42
    const x = side * 8.78
    k.shadow(x, z, 5.84, 1.4, 0.4)
    k.block(x, z, 5.51, 0.41)
    for (let i = 0; i <= 5; i++) {
      const u = x + (i - 2.5) * 1.1
      k.box(u, 1.09, z, 0.034, 2.18, 0.044, graphite)
      k.box(u, 0.035, z, 0.074, 0.036, 0.51, graphite)
    }
    for (const y of [0.116, 1.065, 2.136]) k.box(x, y, z, 5.52, 0.027, 0.031, graphite)
    k.panel(
      x,
      1.13,
      z + 0.031,
      5.5,
      1.94,
      0,
      (c, w, h) => {
        const step = w / 5
        for (let i = 0; i < 5; i++)
          for (let j = 0; j < 2; j++) {
            const px = i * step + 12,
              py = (j * h) / 2 + 4
            c.fillStyle = '#fffbf6'
            c.fillRect(px, py, step - 24, h / 2 - 11)
            c.fillStyle = '#823039'
            c.fillRect(px, py + 7, step - 24, 18)
            c.fillRect(px, py + h / 2 - 20, step - 24, 9)
            c.fillStyle = '#fff7e8'
            c.font = 'bold 12px "Microsoft YaHei", sans-serif'
            c.fillText(['校园风采', '馆藏推荐', '校园文化', '阅读空间', '学在黎安'][i], px + 6, py + 20)
            c.fillStyle = ['#d1c2ad', '#abcbcd', '#c7bcaa', '#9cb0ae', '#c8bda9'][(i + j) % 5]
            c.fillRect(px + 6, py + 31, 57, 47)
            c.fillStyle = '#67918c'
            c.fillRect(px + 6, py + 66, 57, 12)
            for (let a = 0; a < 4; a++) {
              c.fillStyle = '#f7f0d9'
              c.fillRect(px + 14, py + 42 + a * 6, 39, 3)
            }
            c.fillStyle = '#927e78'
            for (let line = 0; line < 12; line++) {
              const dx = line < 8 ? 69 : 6
              c.fillRect(px + dx, py + 32 + line * 6, 119 - dx - (line % 4) * 3, 1.45)
            }
          }
      },
      true,
    )
    k.plant(side * 12.1, 15.43, 1.45)
    k.plant(side * 7.93, 21.2, 1.7)
    // Stanchions and transparent side barriers, clear of the through routes.
    for (let j = 0; j < 3; j++) {
      const u = side * (5.5 + j * 1.04)
      k.cyl(u, 0.53, 20, 0.036, 0.036, 1.06, 'steel')
      k.cyl(u, 0.029, 20, 0.143, 0.143, 0.058, 'steel')
    }
    k.box(side * 6.54, 0.573, 20, 2.05, 0.85, 0.025, 'glass')
    k.box(side * 6.54, 1.046, 20, 2.09, 0.042, 0.042, 'steel')
    k.block(side * 6.54, 20, 2.12, 0.11)
  }
  // Offset the guide and notice from the centreline so a visitor can walk
  // directly from the open doors, through the gate and into the atrium.
  for (const x of [-2.03, 1.83]) {
    const w = x < 0 ? 1.86 : 1.03,
      h = x < 0 ? 1.62 : 2.08
    k.shadow(x, 14.2, w + 0.69, 1, 0.5)
    k.box(x, 0.037, 14.2, w + 0.06, 0.074, 0.42, silver)
    k.box(x, h / 2 + 0.067, 14.2, w + 0.025, h + 0.01, 0.064, white)
    k.block(x, 14.2, w, 0.4)
    k.panel(x, h / 2 + 0.067, 14.235, w, h, 0, (c, W, H) => {
      c.save()
      c.scale(W / 600, H / 600)
      const wash = c.createLinearGradient(0, 0, 0, 600)
      wash.addColorStop(0, x < 0 ? '#fff9ec' : '#94c3d9')
      wash.addColorStop(0.52, '#fffaf3')
      wash.addColorStop(1, x < 0 ? '#e9c695' : '#aed5de')
      c.fillStyle = wash
      c.fillRect(0, 0, 600, 600)
      c.textAlign = 'center'
      if (x < 0) {
        c.fillStyle = '#95362b'
        c.font = 'bold 38px "Microsoft YaHei", sans-serif'
        c.fillText('图书馆区域导览', 300, 75)
        for (let i = 0; i < 3; i++) {
          const px = 120 + i * 180
          for (let j = 0; j < 3; j++) {
            const dx = px + [0, -37, 37][j],
              dy = 134 + (j > 0 ? 92 : 0)
            c.fillStyle = ['#b33e31', '#7cb6a3', '#769ebe'][j]
            c.beginPath()
            c.moveTo(dx, dy)
            c.lineTo(dx + 38, dy + 72)
            c.lineTo(dx - 38, dy + 72)
            c.closePath()
            c.fill()
          }
          c.fillStyle = '#563d33'
          c.font = 'bold 25px "Microsoft YaHei", sans-serif'
          c.fillText(['阅览区', '中庭', '自助借还'][i], px, 366)
        }
        c.font = 'bold 24px Georgia, serif'
        c.fillText('LIBRARY', 300, 516)
      } else {
        c.fillStyle = '#fffbf8'
        c.fillRect(32, 40, 536, 513)
        c.fillStyle = '#2b5a71'
        c.font = 'bold 47px "Microsoft YaHei", sans-serif'
        c.save()
        c.translate(300, 0)
        c.scale(1.55, 1)
        c.fillText('入馆须知', 0, 117)
        c.font = '32px "Microsoft YaHei", sans-serif'
        const lines = ['请保持安静', '请爱护书刊', '请将手机调至静音', '请勿在馆内吸烟']
        lines.forEach((s, i) => {
          c.fillText(s, 0, 217 + i * 84)
          c.fillRect(-140, 239 + i * 84, 280, 1.4)
        })
        c.restore()
      }
      c.restore()
    })
  }
}

export function buildFoyer(k: Kit) {
  entrance(k)
  for (let i = 0; i < 8; i++) reader(k, (i - 3.5) * 1.56)
  overhead(k)
  displays(k)
  // The yellow caution stand in the entrance shot, clear of the middle gate.
  const yellow = '#edac2d'
  k.block(0.87, 21.5, 0.36, 0.36)
  k.shadow(0.87, 21.5, 0.76, 0.64, 0.35)
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      k.rod(0.87 + t * 0.16, 0, 21.5 + s * 0.19, 0.87 + t * 0.112, 0.62, 21.5, 0.024, yellow)
    }
    k.box(0.87, 0.14, 21.5 + s * 0.139, 0.32, 0.14, 0.05, yellow)
  }
  k.box(0.87, 0.375, 21.5, 0.27, 0.45, 0.075, yellow)
  k.box(0.87, 0.62, 21.5, 0.26, 0.055, 0.065, yellow)
  k.label('小心地滑', 0.87, 0.272, 21.542, 0.26, 0.085, yellow, '#3c2d1a')
  k.label('⚠', 0.87, 0.425, 21.542, 0.173, 0.178, yellow, '#3c2d1a')
}
