type Effect = 'bounce' | 'swish' | 'rim' | 'block' | 'release' | 'whistle' | 'dash' | 'cut' | 'slam'
const voices = ['what', 'out', 'man'] as const
type Voice = typeof voices[number]
type Line = { cue: Voice; source?: AudioBufferSourceNode; volume?: GainNode }

// 仅在球场内由用户手势开启。每个声音只合成一次，后续触发只启动一个短音源。
export class CourtSound {
  private context?: AudioContext
  private resuming?: Promise<void>
  private output?: GainNode
  private enabled = true
  private buffers = new Map<Effect, AudioBuffer>()
  private triggered = new Map<Effect, number>()
  private clips = new Map<Voice, Promise<AudioBuffer | undefined>>()
  private pending?: AbortController
  private line?: Line

  get isEnabled() { return this.enabled }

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
      if (this.context.state !== 'running') this.resuming = this.context.resume().catch(() => {})
    } catch { /* 部分内置浏览器禁用音频，游戏仍可进行 */ }
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled
    if (!enabled) this.stopVoice()
    if (this.context && this.output) {
      this.output.gain.setTargetAtTime(enabled ? 1 : 0, this.context.currentTime, 0.005)
    }
  }

  private clip(ctx: BaseAudioContext, cue: Voice) {
    const cached = this.clips.get(cue)
    if (cached) return cached
    const { signal } = this.pending ??= new AbortController()
    const loading = fetch(`/audio/court-${cue}.wav`, { signal })
      .then(async response => {
        if (!response.ok) throw new Error('Court voice unavailable')
        return ctx.decodeAudioData(await response.arrayBuffer())
      })
      .catch(() => {
        if (!signal.aborted) this.clips.delete(cue)
        return undefined
      })
    this.clips.set(cue, loading)
    return loading
  }

  // 仅在有科比出场时预载。选人阶段可以离线解码，发声仍需用户手势解锁。
  preloadVoice() {
    if (!this.enabled || typeof window === 'undefined' || this.clips.size === voices.length) return
    try {
      const decoder = this.context ?? new OfflineAudioContext(1, 1, 24000)
      for (const cue of voices) void this.clip(decoder, cue)
    } catch { /* 不支持离线上下文时由首个事件按需解码 */ }
  }

  voice(cue: Voice) {
    const ctx = this.context, output = this.output
    if (!this.enabled || !ctx || !output || document.hidden) return
    // 防守成功优先于得分，得分优先于出手。同一段语音尚未播完时不重播。
    if (this.line && voices.indexOf(this.line.cue) >= voices.indexOf(cue)) return
    this.stopVoice()
    const line: Line = { cue }
    this.line = line
    // 手机从后台切回时，已缓存的片段可能比 resume() 更快就绪。
    void Promise.all([this.clip(ctx, cue), this.resuming]).then(([buffer]) => {
      if (this.line !== line) return
      if (!buffer || ctx.state !== 'running' || document.hidden) {
        this.line = undefined
        return
      }
      const source = line.source = ctx.createBufferSource()
      const volume = line.volume = ctx.createGain()
      source.buffer = buffer
      source.connect(volume).connect(output)
      source.onended = () => {
        source.disconnect()
        volume.disconnect()
        if (this.line === line) this.line = undefined
      }
      source.start()
    }).catch(() => {
      if (this.line === line) this.line = undefined
    })
  }

  stopVoice() {
    const line = this.line
    this.line = undefined // 尚在加载的语音也随之作废。
    if (line?.source && line.volume) {
      const now = line.source.context.currentTime
      line.volume.gain.setTargetAtTime(0, now, 0.003)
      line.source.stop(now + 0.016)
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
    this.stopVoice()
    this.pending?.abort()
    this.pending = undefined
    this.clips.clear()
    this.output?.disconnect()
    if (this.context) void this.context.close().catch(() => {})
    this.context = undefined
    this.resuming = undefined
    this.output = undefined
    this.buffers.clear()
    this.triggered.clear()
  }
}

const lengths = { bounce: 0.24, swish: 0.29, rim: 0.36, block: 0.19, release: 0.135, whistle: 0.37, dash: 0.23, cut: 0.17, slam: 0.52 }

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
    case 'cut':
      // 短促的球鞋摩擦声，与直线突破的风声区分。
      layer(0, 0.006, 0.125, 0.25, 750, 3600, true)
      layer(0.006, 0.008, 0.084, 0.066, 940, 1510)
      layer(0.05, 0.004, 0.097, 0.038, 1340, 820)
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
