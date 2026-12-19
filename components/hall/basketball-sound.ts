type Effect = 'bounce' | 'swish' | 'rim' | 'block' | 'release' | 'whistle' | 'dash' | 'slam'

// 仅在球场内由用户手势开启。每个声音只合成一次，后续触发只启动一个短音源。
export class CourtSound {
  private context?: AudioContext
  private output?: GainNode
  private enabled = true
  private buffers = new Map<Effect, AudioBuffer>()
  private triggered = new Map<Effect, number>()

  unlock() {
    if (!this.enabled || typeof window === 'undefined') return
    try {
      if (!this.context) {
        const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!Audio) return
        const ctx = new Audio({ latencyHint: 'interactive' })
        this.context = ctx
        this.output = ctx.createGain()
        this.output.connect(ctx.destination)
      }
      if (this.context.state !== 'running') void this.context.resume().catch(() => {})
    } catch { /* 部分内置浏览器禁用音频，游戏仍可进行 */ }
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled
    if (this.context && this.output) {
      this.output.gain.setTargetAtTime(enabled ? 1 : 0, this.context.currentTime, 0.005)
    }
  }

  play(effect: Effect) {
    const ctx = this.context
    if (!this.enabled || !ctx || !this.output || ctx.state !== 'running') return
    // 避免同一次碰撞的相邻物理帧叠音。
    const now = ctx.currentTime
    if (now - (this.triggered.get(effect) ?? -1) < 0.085) return
    this.triggered.set(effect, now)
    try {
      let buffer = this.buffers.get(effect)
      if (!buffer) {
        buffer = synthesize(ctx, effect)
        this.buffers.set(effect, buffer)
      }
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.playbackRate.value = 0.975 + Math.random() * 0.05
      source.connect(this.output)
      source.onended = () => source.disconnect()
      source.start()
    } catch { /* 系统回收音频资源时跳过本次反馈 */ }
  }

  dispose() {
    this.output?.disconnect()
    if (this.context) void this.context.close().catch(() => {})
    this.context = undefined
    this.output = undefined
    this.buffers.clear()
    this.triggered.clear()
  }
}

const lengths = { bounce: 0.24, swish: 0.29, rim: 0.36, block: 0.19, release: 0.135, whistle: 0.37, dash: 0.23, slam: 0.52 }

function synthesize(ctx: AudioContext, effect: Effect) {
  // 高频上限 7.2 kHz；固定单声道 24 kHz。
  const rate = 24000
  const buffer = ctx.createBuffer(1, Math.ceil(rate * (lengths[effect] + 0.11)), rate)
  const data = buffer.getChannelData(0)

  // 指数扫频模拟橡胶与金属共振。噪声经过两级滤波，保留指定频段的摩擦声。
  function layer(start: number, attack: number, decay: number, gain: number, from: number, to: number, noise = false) {
    let phase = 0, low = 0, high = 0
    const lowCut = 1 - Math.exp(-2 * Math.PI * from / rate)
    const highCut = 1 - Math.exp(-2 * Math.PI * to / rate)
    const falloff = Math.exp(-6 / (decay * rate))
    const rise = Math.ceil(attack * rate)
    const step = 2 * Math.PI * to / rate
    let bend = 2 * Math.PI * (from - to) / rate
    let volume = 0
    const offset = Math.round(start * rate)
    const count = Math.ceil((attack + decay) * rate)
    for (let i = 0; i < count; i++) {
      volume = i < rise ? gain * i / rise : volume * falloff
      if (noise) {
        const sample = Math.random() * 2 - 1
        low += lowCut * (sample - low)
        high += highCut * (sample - high)
        data[i + offset] += volume * (high - low) * 0.82
      } else {
        phase += step + bend
        bend *= falloff
        data[i + offset] += volume * Math.sin(phase)
      }
    }
  }
  switch (effect) {
    case 'slam':
      // 压筐的低频冲击、支架共鸣和篮网回弹。
      layer(0, 0.001, 0.32, 0.34, 245, 78)
      layer(0, 0.002, 0.085, 0.48, 270, 4100, true)
      layer(0.005, 0.001, 0.465, 0.14, 482, 445)
      layer(0.009, 0.001, 0.318, 0.07, 838, 820)
      layer(0.04, 0.026, 0.246, 0.52, 890, 5900, true)
      layer(0.23, 0.007, 0.24, 0.065, 320, 226)
      break
    case 'bounce':
      layer(0, 0.002, 0.208, 0.26, 192, 93)
      layer(0, 0.001, 0.117, 0.136, 345, 172)
      layer(0, 0.001, 0.081, 0.46, 384, 3350, true)
      layer(0.009, 0.002, 0.156, 0.082, 512, 460)
      break
    case 'swish':
      layer(0, 0.04, 0.218, 0.34, 1780, 7200, true)
      layer(0.046, 0.02, 0.176, 0.49, 480, 3630, true)
      layer(0.114, 0.004, 0.144, 0.38, 720, 4930, true)
      layer(0.117, 0.002, 0.123, 0.103, 563, 228)
      break
    case 'rim':
      layer(0, 0.001, 0.061, 0.36, 550, 4270, true)
      layer(0, 0.001, 0.117, 0.19, 276, 130)
      layer(0, 0.002, 0.343, 0.114, 548, 532)
      layer(0, 0.001, 0.244, 0.078, 864, 860)
      layer(0, 0.001, 0.156, 0.046, 1547, 1525)
      break
    case 'block':
      layer(0, 0.001, 0.151, 0.255, 354, 124)
      layer(0, 0.001, 0.102, 0.66, 380, 4380, true)
      layer(0.017, 0.002, 0.117, 0.38, 220, 2760, true)
      break
    case 'release':
      layer(0, 0.027, 0.108, 0.34, 770, 3600, true)
      layer(0.035, 0.002, 0.066, 0.07, 469, 255)
      break
    case 'whistle':
      layer(0, 0.032, 0.273, 0.089, 1260, 1790)
      layer(0, 0.044, 0.322, 0.058, 1340, 1813)
      layer(0, 0.02, 0.29, 0.18, 1230, 5320, true)
      break
    case 'dash':
      layer(0, 0.008, 0.184, 0.39, 460, 2610, true)
      layer(0.011, 0.012, 0.093, 0.088, 630, 1370)
      layer(0.043, 0.016, 0.156, 0.084, 1460, 792)
      break
  }
  // 倒序叠加短反射，避免反馈和常驻的混响节点。
  for (const [seconds, gain] of [[0.033, 0.13], [0.061, 0.076]]) {
    const delay = Math.round(seconds * rate)
    for (let i = data.length - 1; i >= delay; i--) data[i] += data[i - delay] * gain
  }
  return buffer
}
