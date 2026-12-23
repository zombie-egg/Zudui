import * as THREE from 'three'

import {
  TAUNT_TIME, FALL_TIME, BALL_RADIUS, DRIBBLE_BALL, HOOP, INTERCEPT_SECONDS, KOBE_READY_BALL, READY_BALL, finishCarry, finishHand, finishReach,
  blockLiftBonus, finishTempo, jumpBoost, slamLift, finishRelease, finishTravel, moveDuration, shotTime, type Ball, type CourtPlayer, type Finish, type PlayStyle,
} from '@/lib/basketball'
import { buildModel } from './basketball-model'

export type AthletePose = {
  pose: CourtPlayer
  ball: Ball | null
  blocked: boolean
  moving: boolean
  offense: boolean
  charging: boolean
  /** 完成收球时的蓄力条进度 */
  gatherBy?: number
  /** 出手后的秒数，球在手中时为 null */
  flight: number | null
  /** 0–1 的封盖跳高，以及球员局部坐标系中的横向、前进速度 */
  block?: number
  strafe?: number
  forward?: number
  recoil?: number
}

const down = new THREE.Vector3(0, -1, 0)
const curlAxis = new THREE.Vector3(1, 0, 0)
const { smoothstep, lerp } = THREE.MathUtils

// 起跳高度、滞空时长、落脚前移和出手后的手臂停留。正值向前，负值后仰。
const jumpShots = {
  sniper: { height: 0.195, duration: 0.37, drift: 0.17, hold: 0.59, roll: 0.10 },
  handle: { height: 0.274, duration: 0.46, drift: -0.055, hold: 0.31, roll: 0.23 },
  power:  { height: 0.235, duration: 0.41, drift: 0.05, hold: 0.35, roll: 0.04 },
  guard:  { height: 0.286, duration: 0.47, drift: 0.03, hold: 0.49, roll: 0.085 },
  kobe:   { height: 0.334, duration: 0.535, drift: -0.545, hold: 0.59, roll: 0.26 },
  young:  { height: 0.262, duration: 0.43, drift: 0.11, hold: 0.51, roll: 0.14 },
}

export function buildAthlete(style: PlayStyle, alternate = false) {
  const { mesh, core, head, sides, height, accent } = buildModel(style, alternate)
  // 骨骼在各自的局部空间解算。上篮和挂框的落点则以米计，不能随身高缩放。
  const toLocalY = 1 / height
  const root = new THREE.Group()
  root.add(mesh)

  // 双段反解，肘朝外、膝朝前。所有关节均使用球员局部坐标，转身不影响运球手和脚底。
  const axis = new THREE.Vector3(), hinge = new THREE.Vector3(), target = new THREE.Vector3()
  const previousArm = new THREE.Vector3(), across = new THREE.Vector3()
  let elbowCos = -1, elbowSin = 0
  const curl = new THREE.Quaternion()
  const ballAnchor = new THREE.Vector3(DRIBBLE_BALL.x, DRIBBLE_BALL.y, DRIBBLE_BALL.z)
  function chain(start: THREE.Bone, mid: THREE.Bone, end: THREE.Bone, a: number, b: number, elbow = false) {
    axis.subVectors(end.position, start.position)
    const length = Math.max(0.001, axis.length())
    axis.divideScalar(length)
    const center = (length * length + a * a - b * b) / (2 * length)
    const radius = Math.sqrt(Math.max(0, a * a - center * center))
    hinge.addScaledVector(axis, -hinge.dot(axis)).normalize()
    // 扣篮松框或拉杆收臂时，腕点可能掠过肘部参考方向，直接投影会让肘翻转近 180°。
    // 把上一帧的上臂投影到新平面，只限制绕肩腕轴的转速，手腕和球仍逐帧对齐。
    if (elbow && radius > 0.025 && elbowCos > -1) {
      previousArm.copy(down).applyQuaternion(start.quaternion)
      previousArm.addScaledVector(axis, -previousArm.dot(axis))
      if (previousArm.lengthSq() > 0.007) {
        previousArm.normalize()
        if (previousArm.dot(hinge) < elbowCos) {
          across.crossVectors(axis, previousArm)
          const sign = across.dot(hinge) < 0 ? -1 : 1
          hinge.copy(previousArm).multiplyScalar(elbowCos).addScaledVector(across, elbowSin * sign)
        }
      }
    }
    mid.position.copy(start.position).addScaledVector(axis, center).addScaledVector(hinge, radius)
    start.quaternion.setFromUnitVectors(down, axis.subVectors(mid.position, start.position).normalize())
    mid.quaternion.setFromUnitVectors(down, axis.subVectors(end.position, mid.position).normalize())
    const stretch = Math.max(1, length / (a + b))
    start.scale.y = mid.scale.y = stretch
  }

  function arm(side: typeof sides[number], bend: number) {
    const { upper, lower, hand, fingers } = side
    // 跑动和转体时先约束腕点到最大臂展，避免反解把前臂拉成长条。
    axis.subVectors(hand.position, upper.position)
    if (axis.lengthSq() > 0.608 ** 2) hand.position.copy(upper.position).addScaledVector(axis, 0.608 / axis.length())
    chain(upper, lower, hand, 0.309, 0.28, true)
    fingers.position.set(0, -0.074, 0).applyQuaternion(hand.quaternion).add(hand.position)
    fingers.quaternion.copy(hand.quaternion).multiply(curl.setFromAxisAngle(curlAxis, bend))
  }

  let blockedAt = -1
  // 单脚起跳。球与腕点共用物理层的轨迹，离手后只做随挥，不再追着飞出去的球。
  function layup(p: CourtPlayer, kind: Finish, t: number, blocked: boolean) {
    const release = finishRelease(kind)
    const reverse = kind === 'reverse'
    const double = reverse || kind === 'clutch'
    const floater = kind === 'floater'
    const reach = kind === 'reach'
    const endHand = finishHand(kind, p)
    if (blocked && blockedAt < 0) blockedAt = Math.min(t, release)
    const carryTime = blocked ? blockedAt : Math.min(t, release)
    const u = carryTime / release
    const distance = Math.hypot(HOOP.x - p.x, HOOP.z - p.z)
    const takeoff = double ? 0.125 : 0.105
    const landing = blocked ? 0.84 : release + (double ? 0.32 : 0.345)
    const phase = THREE.MathUtils.clamp((t - takeoff) / (landing - takeoff), 0, 1)
    const air = 4 * phase * (1 - phase)
    const plant = smoothstep(t, 0, takeoff) * (1 - smoothstep(t, takeoff, takeoff + 0.115))
    const sink = smoothstep(t, landing - 0.04, landing + 0.068) * (1 - smoothstep(t, landing + 0.068, landing + 0.26))
    const returnAt = blocked ? 0.98 : 1.77
    const retreat = smoothstep(t, blocked ? 0.68 : landing - 0.06, returnAt)
    const backStep = Math.sin(retreat * 2 * Math.PI)
    const ball = finishCarry(kind, carryTime, p)
    const releaseBlend = blocked ? 0 : smoothstep(t, release, release + 0.15)
    const grip = 1 - (blocked ? smoothstep(t, blockedAt, blockedAt + 0.17) :
      smoothstep(t, release + 0.105, landing + 0.045))
    const transfer = double ? smoothstep(u, 0.49, 0.83) : 0
    const side = lerp(p.hand, endHand, transfer)
    const tuck = double ? Math.sin(Math.PI * transfer) : 0
    const send = smoothstep(u, double ? 0.70 : 0.45, 1)
    const twist = (reverse ? 1.12 : double ? 0.68 : 0.36) * side
    const lift = air * ((double ? 0.68 : reach ? 0.755 : floater ? 0.57 : 0.55) + (toLocalY - 1) * 2.28)
    const y = 0.847 + lift - 0.112 * plant - 0.145 * sink
    const lean = 0.085 * side * air + 0.042 * p.hand * plant
    mesh.position.z = (finishTravel(kind, distance) * finishReach(kind, carryTime)
      + 0.24 * smoothstep(t, release, landing)) * (1 - retreat)
    core.position.set(lean, y, -0.052 + 0.064 * air)
    core.rotation.set(0.14 + plant * 0.22 + 0.27 * sink + 0.32 * tuck - 0.23 * air,
      -twist * air - 0.13 * backStep, side * air * (reverse ? 0.31 : 0.17) - 0.14 * side * tuck)
    head.position.set(0, 0.757, 0.025).applyQuaternion(core.quaternion).add(core.position)
    head.rotation.set(-0.15 - 0.36 * air + 0.19 * sink, core.rotation.y * 0.29, core.rotation.z * 0.42)

    for (const part of sides) {
      const { s, thigh, calf, foot, upper, hand } = part
      // 第一步提同侧膝，收球后空中剪腿，落地后分两步卸力。
      const lead = (1 + s * side) / 2
      const kick = air * (lead - 0.5) * (double ? 0.88 : 0.76)
      const step = Math.max(0, s * backStep)
      thigh.position.set(lean + s * 0.1, y, core.position.z)
      foot.position.set(s * (0.18 + 0.08 * sink + 0.11 * air) + twist * 0.16 * air,
        0.102 + lift + air * (0.255 + 0.099 * lead + 0.065 * tuck) + step * 0.135,
        -s * 0.074 + kick - air * 0.086 - p.hand * s * 0.18 * plant + s * 0.21 * backStep)
      foot.rotation.set(air * (1.02 - 0.81 * lead) + 0.32 * step, s * 0.15 - twist * 0.34 * air, 0)
      hinge.set(s * 0.24 - twist * 0.5 * air, 0, 1)
      chain(thigh, calf, foot, 0.404, 0.403)

      // 拉杆在最低处双手交接，辅助手随后向外摆开维持平衡。
      const carry = double ? s === p.hand ? 1 - smoothstep(u, 0.64, 0.79) :
        smoothstep(u, 0.52, 0.655) : s === p.hand ? 1 : 0
      const hold = grip * carry
      upper.position.set(0.223 * s * core.scale.x, 0.487 + 0.053 * send * hold, 0.043 * hold)
        .applyQuaternion(core.quaternion).add(core.position)
      const wrist = hand.position
      wrist.set(s * (0.35 + 0.31 * air), y + 0.115 + (double ? 0.26 : 0.155) * air + 0.16 * sink,
        0.17 - 0.38 * air + 0.23 * sink - 0.13 * s * backStep)
      if (hold > 0) {
        const turn = smoothstep(u, 0.19, 0.42)
        target.set(ball.x + s * (0.035 + 0.074 * tuck) - s * 0.06 * releaseBlend,
          ball.y * toLocalY + 0.161 - 0.291 * turn + 0.15 * tuck,
          ball.z - 0.081 + 0.056 * turn)
        target.y = lerp(target.y, y + (reach ? 1.107 : 0.979), releaseBlend)
        target.z += (floater ? 0.028 : 0.105) * releaseBlend
        wrist.lerp(target, hold)
      }
      const flip = smoothstep(u, 0.13, 0.43)
      hand.rotation.set(-0.55 - hold * (0.73 + flip * (floater ? 1.4 : 0.72) - 0.93 * releaseBlend),
        s * hold * (reverse ? 0.98 : 0.36), s * (0.17 - hold * flip * 0.54))
      hinge.set(s * (0.71 - 0.36 * send), -0.8, -0.56 + 0.82 * send)
      arm(part, 0.25 + 0.48 * tuck + 0.31 * releaseBlend * hold)
    }
  }

  // 篮筐相对持球人始终在局部 +Z。起跳随球移动，抓框时腕部锁在篮圈，
  // 此后身体荡回、屈膝卸力。封盖成立则从断球帧收臂落地，不播放挂框和庆祝。
  function slam(p: CourtPlayer, ball: Ball, blocked: boolean) {
    const t = ball.age, side = p.hand
    const power = ball.finish === 'power'
    const distance = Math.hypot(HOOP.x - p.x, HOOP.z - p.z)
    if (blocked && blockedAt < 0) blockedAt = Math.min(t, 0.37)
    const ascent = blocked ? Math.min(t, blockedAt + 0.045) : t
    const dip = smoothstep(t, 0, 0.09)
    const rise = 1 - (1 - THREE.MathUtils.clamp((ascent - 0.09) / 0.365, 0, 1)) ** 2.25
    const reach = finishReach(power ? 'power' : 'tomahawk', ascent)
    const contact = smoothstep(ascent, 0.452, 0.536)
    const hang = smoothstep(ascent, 0.46, 0.68)
    const release = blocked ? blockedAt : power ? 0.78 : 0.69
    const landing = blocked ? 0.74 : release + 0.335
    const letGo = smoothstep(t, release, release + 0.21)
    const drop = THREE.MathUtils.clamp((t - release - 0.04) / (landing - release - 0.04), 0, 1) ** 2
    const sink = smoothstep(t, landing - 0.018, landing + 0.068) * (1 - smoothstep(t, landing + 0.068, landing + 0.225))
    const air = rise * (1 - drop)
    const swing = Math.sin(Math.PI * smoothstep(t, 0.49, 0.99))
    const retreat = 1 - smoothstep(t, release, blocked ? 0.96 : 1.64)
    const stride = Math.sin(Math.PI * 2 * smoothstep(t, landing, landing + 0.52))
    const salute = blocked ? 0 : smoothstep(t, 1.21, 1.41) * (1 - smoothstep(t, 1.59, 1.86))
    const punch = smoothstep(t, 1.38, 1.51)
    const shrug = rise * (1 - hang) * (1 - letGo)
    const y = lerp(0.847 - 0.154 * dip + (1.286 + (toLocalY - 1) * 2.76) * rise - 0.378 * hang, 0.847, drop) - 0.188 * sink + (blocked ? 0 : slamLift(p, t) * toLocalY)
    mesh.position.z = finishTravel(power ? 'power' : 'tomahawk', distance) * reach * retreat
    const windup = power ? 0 : Math.sin(Math.PI * reach) * (1 - letGo)
    const lean = side * (0.08 * dip * (1 - rise) - 0.092 * reach * (1 - hang))
    core.position.set(lean, y, -0.052 + 0.114 * swing)
    core.rotation.set(0.14 + 0.26 * dip * (1 - rise) * (1 - drop) - 0.123 * air + 0.32 * sink - 0.21 * salute,
      side * (0.27 * air * (1 - hang) + 1.05 * salute + 0.49 * windup - (power ? 0 : 0.34 * swing)),
      side * (0.13 * air - 0.16 * salute + 0.21 * windup))
    head.position.set(0, 0.757, 0.025).applyQuaternion(core.quaternion).add(core.position)
    head.rotation.set(-0.15 - 0.22 * air + 0.34 * sink, side * 1.26 * salute, 0.04 * side * air)

    // 抬膝与后摆腿错开，挂框时脚随惯性前摆，落地后迈步收势。
    const dx = ball.x - p.x, dz = ball.z - p.z
    const sin = Math.sin(p.dir), cos = Math.cos(p.dir)
    const ballX = dx * cos - dz * sin
    const ballZ = dx * sin + dz * cos - mesh.position.z
    for (const part of sides) {
      const { s, thigh, calf, foot, upper, hand } = part
      const strong = s === side
      const tuck = air * (1 - hang)
      const backStep = Math.max(0, s * side * stride)
      thigh.position.set(0.1 * s + lean, y, core.position.z)
      foot.position.set(s * (0.18 + 0.12 * sink + 0.065 * salute),
        0.102 + Math.max(0, y - 0.847) + tuck * (strong ? 0.32 : 0.235) + swing * 0.21 + backStep * 0.132,
        s * (0.14 * dip * (1 - rise) - 0.074 + 0.22 * stride) + tuck * (strong ? power ? 0.22 : 0.37 : -0.44) + swing * 0.378)
      foot.rotation.set(tuck * (strong ? 0.18 : 1.08) - 0.35 * swing + 0.44 * backStep, s * 0.152, 0)
      hinge.set(s * 0.32, 0, 1)
      chain(thigh, calf, foot, 0.404, 0.403)

      const raise = strong || power ? shrug : 0
      upper.position.set(0.223 * s * core.scale.x, 0.487 + 0.049 * raise, 0.061 * raise)
        .applyQuaternion(core.quaternion).add(core.position)
      const wrist = hand.position
      wrist.set(s * (0.38 + 0.11 * air + 0.21 * windup), y + 0.165 + 0.17 * air + 0.21 * sink + 0.28 * windup, 0.19 - 0.42 * air + 0.18 * sink)
      // 双臂重扣与单臂劈扣共用篮圈上的握点，抬球、压腕、屈指三个关节分开驱动。
      const carry = strong ? 1 : power ? smoothstep(ascent, 0.20, 0.395) : 0
      const grip = carry * (1 - letGo)
      if (grip > 0) {
        target.set(ballX + s * 0.108, ball.y * toLocalY + 0.157 - 0.205 * rise, ballZ - 0.157)
        if (blocked) {
          target.set(s * 0.32, y + 0.85, 0.37)
        } else {
          target.x = lerp(target.x, s * 0.155, contact)
          target.y = lerp(target.y, HOOP.y * toLocalY + 0.036, contact)
          target.z = lerp(target.z, distance - mesh.position.z - 0.343, contact)
        }
        wrist.lerp(target, grip)
      }
      if (salute > 0) {
        if (strong) target.set(s * (0.133 + punch * 0.28), 0.403 - 0.245 * punch, 0.237)
        else target.set(s * 0.41, 0.252, -0.168)
        wrist.lerp(target.applyQuaternion(core.quaternion).add(core.position), salute)
      }
      hand.rotation.set(-0.65 - grip * (0.74 + 1.04 * rise - 0.77 * contact) - 1.49 * salute, 0, s * 0.18)
      hinge.set(s * 0.95, -0.43, -0.73 + 1.05 * grip * rise)
      arm(part, 1.49 * contact * grip + 2.42 * salute)
    }
  }

  // 选人时沿用实战骨架；把球收在腰侧，给胸前的号码留出空间。
  function portrait(time: number) {
    elbowCos = -1
    const breath = Math.sin(time * 2.45)
    const sway = Math.sin(time * 1.42)
    const y = 0.887 + 0.008 * breath
    mesh.position.z = 0
    core.position.set(0.018, y, 0)
    core.rotation.set(0.018 * breath, -0.14 + 0.07 * sway, 0.018)
    head.position.set(0, 0.757, 0.025).applyQuaternion(core.quaternion).add(core.position)
    head.rotation.set(0.021 - 0.024 * breath, 0.12 * sway, -0.036)
    ballAnchor.set(-0.331, (y + 0.17) * height, 0.209)
    for (const part of sides) {
      const { s, thigh, calf, foot, upper, hand } = part
      thigh.position.set(s * 0.1 + core.position.x, y, 0)
      foot.position.set(s * 0.198, 0.102, -0.08 * s)
      foot.rotation.set(0, s * 0.18, 0)
      hinge.set(s * 0.28, 0, 1)
      chain(thigh, calf, foot, 0.404, 0.403)
      upper.position.set(0.223 * s * core.scale.x, 0.487, 0).applyQuaternion(core.quaternion).add(core.position)
      if (s < 0) {
        hand.position.set(-0.408, y + 0.073, 0.286)
        hand.rotation.set(-2.29, 0.59, 0.71)
        hinge.set(-0.49, -0.94, -0.7)
      } else {
        hand.position.set(0.327 + 0.017 * sway, y - 0.06, 0.136)
        hand.rotation.set(-0.35, -0.4, 0.12)
        hinge.set(0.86, -0.43, -1)
      }
      arm(part, s < 0 ? 0.71 : 0.48)
    }
  }

  let speed = 0, gather = 0, phase = 0, dribble = 0
  let lastDrive = 1, lastHand = -1, pickupHand = -1
  let lateralStep = 0, forwardStep = 0
  const pickup = new THREE.Vector3()
  function animate(time: number, dt: number, pose: AthletePose) {
    const { moving, charging, offense, flight, block = 0, strafe = 0, forward = 1, pose: p } = pose
    const elbowStep = Math.min(Math.PI, dt * 25)
    elbowCos = Math.cos(elbowStep)
    elbowSin = Math.sin(elbowStep)
    if (!pose.blocked) blockedAt = -1
    if (offense && pose.ball?.finish) {
      speed = gather = dribble = 0
      lastDrive = 1
      lastHand = p.hand
      if (pose.ball.dunk) slam(p, pose.ball, pose.blocked)
      else layup(p, pose.ball.finish, pose.ball.age * finishTempo(p), pose.blocked)
      return
    }
    mesh.position.z = 0
    // 换手时用同一份动作进度驱动球、髋部和双脚。前半程压低试探，拍地后另一只手接球。
    const driving = offense && p.dashLeft > 0 && !pose.ball
    const t = driving ? 1 - p.dashLeft / moveDuration(p.move, p) : 1
    if (t < lastDrive - 0.2) {
      pickup.copy(ballAnchor)
      pickupHand = lastHand
    }
    lastDrive = t
    lastHand = p.hand
    const cut = driving ? smoothstep(t, 0, 0.24) * (1 - smoothstep(t, 0.69, 1)) : 0
    const cross = p.move === 'cross' ? cut : 0
    const wideCross = p.style === 'young' ? cross : 0
    const split = p.move === 'between' ? cut : 0
    const wrap = p.move === 'behind' ? cut : 0
    // 输入指定的是落球侧。同侧连续切入时做一次内收再外摆，避免开头凭空换手。
    const sameSide = driving && p.move !== 'dash' && pickupHand === p.hand
    const transfer = smoothstep(t, 0.14, 0.78)
    const switchAt = p.move === 'dash' || sameSide ? 1 : transfer
    const inside = sameSide ? (p.move === 'cross' ? 0.68 : 1) * Math.sin(Math.PI * transfer) : 0
    const carrySide = p.hand * (2 * switchAt - 1 - inside)
    const sway = cut * carrySide
    const elapsed = offense && flight !== null ? flight : 10
    // 球先过髋，再从投篮侧送到额前。离手后屈腕，辅助手先放下。
    const sniper = p.style === 'sniper'
    const kobe = p.style === 'kobe'
    const ready = kobe ? KOBE_READY_BALL : READY_BALL
    const shot = jumpShots[p.style]
    const release = 1 - smoothstep(elapsed, shot.hold, shot.hold + 0.32)
    const fade = p.jumper === 'fade'
    const pullup = p.jumper === 'pullup'
    const duration = shot.duration + (fade ? 0.063 : 0)
    const jump = Math.min(1, elapsed / duration)
    const launch = 4 * jump * (1 - jump)
    const lift = block * (0.59 + blockLiftBonus(p)) + launch * (shot.height + jumpBoost(p) * 0.48 + (fade ? 0.059 : pullup ? 0.034 : 0))
    const follow = smoothstep(elapsed, 0, sniper ? 0.085 : 0.13)
    const land = smoothstep(jump, 0.91, 1) * (1 - smoothstep(elapsed, duration + 0.04, duration + 0.245))
    const drift = kobe ? (p.special ? -0.93 : shot.drift) : fade ? -0.375 : pullup ? 0.205 : shot.drift
    const recover = smoothstep(elapsed, duration + 0.04, duration + 0.46)
    const resetStep = Math.sin(recover * 2 * Math.PI) * Math.abs(drift)
    mesh.position.z = drift * smoothstep(jump, 0, 0.96) * (1 - recover)
    // 盖帽先展开手臂再完全伸直。姚明的额外跳高只影响高度，不缩短抬手时间。
    const contest = smoothstep(block, 0, p.style === 'guard' ? 0.42 : 0.36)
    // 假投沿原轨迹放下球，换权、正式出手或新动作则直接交给各自的动画。
    if (charging) {
      const progress = THREE.MathUtils.clamp(pose.gatherBy ?? 0.51, 0.1, 0.51)
      const gatherTime = Math.min(0.53, progress * shotTime(p) / 1000)
      gather = Math.min(1, gather + dt / gatherTime)
    } else if (offense && flight === null && !driving && !p.interceptLeft && !p.taunt) gather = Math.max(0, gather - dt / 0.21)
    else gather = 0
    const set = Math.max(smoothstep(gather, 0, 1), release)
    const load = Math.sin(Math.PI * gather)
    const blend = 1 - Math.exp(-18 * dt)
    // 输入反向时只缓动模型的倾身和步幅，实际移动仍立即响应。
    lateralStep = lerp(lateralStep, strafe, blend)
    forwardStep = lerp(forwardStep, forward, blend)
    speed = lerp(speed, moving && !charging && lift < 0.01 ? 1 : 0, 1 - Math.exp(-15 * dt))
    phase += dt * (driving ? 16 : offense ? 10 : 12)
    // 抛物线顶点与手掌相接。收球时冻结相位，防止两手上举期间球继续往下落。
    if (driving) dribble = 0
    else if (!gather && !charging && !p.taunt && flight === null) dribble = (dribble + dt * (1.76 + 0.63 * speed)) % 1
    const dribbleHeight = 1 - (2 * Math.min(dribble, 1 - dribble)) ** 2
    const step = speed * Math.sin(phase)
    const breathe = 0.009 * Math.sin(time * 3)
    // 断球先抢到对手身前，随后转身护球。肘击收腕屈臂，抢断则压低重心横向掏球。
    const intercept = offense && p.interceptLeft > 0
    const progress = intercept ? 1 - p.interceptLeft / (p.stealDuration ?? INTERCEPT_SECONDS) : 1
    const lunge = smoothstep(progress, 0, 0.29) * (1 - smoothstep(progress, 0.39, 0.98))
    const reach = kobe ? 0.64 : 1
    const retreat = pose.recoil ?? 0
    const stance = offense ? (p.style === 'handle' ? 0.814 : 0.847) : (p.style === 'guard' ? 0.73 : 0.774)
    const dance = 1 - (p.taunt ?? 0) / TAUNT_TIME
    const show = smoothstep(dance, 0, 0.18) * (1 - smoothstep(dance, 0.78, 1))
    const beat = Math.sin(6 * Math.PI * dance)
    const stomp = p.style === 'power' ? show : 0
    const down = 1 - (p.fall ?? 0) / FALL_TIME
    const fall = smoothstep(down, 0, 0.36) * (1 - smoothstep(down, 0.55, 1))
    const y = -0.52 * fall - 0.085 * stomp * Math.abs(beat) + lerp(stance, 0.905, Math.min(1, 5 * lift)) + lift + breathe - 0.035 * Math.abs(step)
      - lunge * reach * 0.142 - 0.068 * retreat - wideCross * 0.063
      - (pullup ? 0.169 : 0.117) * load - 0.109 * land - cut * 0.083 - split * 0.087 - cross * 0.043
    core.position.set(step * 0.021 + (0.091 + 0.068 * wideCross) * sway, y,
      -0.052 + lift * 0.12 - 0.085 * wrap + lunge * 0.114 - retreat * 0.088)
    core.rotation.set((0.14 + speed * 0.12) * (1 - set) - block * 0.07 + 0.14 * cut
      + 0.16 * load + (drift * 0.54 - 0.11) * launch + 0.235 * land
      - (kobe ? 0.088 * set : 0) + 0.45 * lunge * reach - 0.33 * retreat,
      0.12 * step - (offense ? p.hand * 0.105 : 0) * (1 - set) + 0.68 * carrySide * wrap - 0.32 * p.hand * split
      + shot.roll * set * (1 + launch) - 0.62 * lunge * p.hand + 0.29 * retreat,
      -lateralStep * speed * 0.13 - (0.26 + 0.139 * wideCross) * sway - 0.083 * launch - 0.17 * lunge * p.hand)
    core.rotation.x -= fall * 0.85
    core.rotation.z += show * (sniper ? -p.hand * 0.22 : 0.10 * beat) + fall * 0.32
    core.position.z -= fall * 0.28
    head.position.set(0, 0.757, 0.025).applyQuaternion(core.quaternion).add(core.position)
    head.rotation.set(-0.093 - set * 0.11, core.rotation.y * 0.25, core.rotation.z * 0.5)

    if (sniper) head.rotation.z -= p.hand * show * 0.36
    const bounce = lerp(BALL_RADIUS, DRIBBLE_BALL.y, dribbleHeight)
    ballAnchor.set(
      lerp(Math.abs(DRIBBLE_BALL.x) * p.hand, ready.x, set) - 0.123 * load,
      lerp(bounce, ready.y, set) - 0.12 * load,
      lerp(DRIBBLE_BALL.z, ready.z, set) + 0.19 * Math.sin(set * Math.PI),
    )
    if (driving) {
      const descent = t < 0.46 ? t / 0.46 : (1 - t) / 0.54
      const around = p.move === 'behind' ? smoothstep(t, 0, 0.41) * (1 - smoothstep(t, 0.58, 1)) : 0
      ballAnchor.set(
        carrySide * (0.46 + 0.105 * cut + 0.14 * cross + 0.171 * wideCross),
        lerp(0.9 - 0.16 * cut, BALL_RADIUS, descent ** 2),
        0.25 + 0.38 * cross + 0.4 * (cut - cross - split - wrap)
          - 0.91 * around - (0.28 + 0.44 * (2 * transfer - 1)) * split,
      ).lerp(pickup, 1 - smoothstep(t, 0, 0.22))
    }
    if (intercept) {
      dribble = 0
      const tuck = smoothstep(progress, 0.27, 1)
      ballAnchor.set(p.hand * lerp(-0.065, 0.46, tuck),
        lerp(kobe ? 1.21 : 0.81, 0.9, tuck), lerp(kobe ? 0.56 : 0.81, 0.25, tuck))
    }
    if (show) {
      // 贴脸抱球、踏步托球或把球收到肋下，动作结束再从同侧继续运球。
      if (sniper) target.set(head.position.x + p.hand * 0.186, (head.position.y - 0.17) * height, 0.265)
      else if (stomp) target.set(p.hand * 0.39, (y + 0.4 + beat * 0.26) * height, 0.37)
      else target.set(p.hand * 0.33, (y + 0.18) * height, 0.212)
      ballAnchor.lerp(target, show)
    }
    for (const part of sides) {
      const { s, thigh, calf, foot, upper, hand } = part
      const stride = s * step
      const stepLift = Math.max(0, -s * Math.cos(phase)) * speed * (1 - cut)
      thigh.position.set(s * 0.1 + core.position.x, y, core.position.z)
      foot.position.set(s * (offense ? 0.181 : 0.263) + stride * lateralStep * (offense ? 0.089 : 0.145) * (1 - cut)
        + s * (0.167 * cross + 0.11 * wideCross + 0.145 * split + 0.059 * wrap + 0.091 * lunge),
        0.102 + lift + stepLift * 0.139 + launch * (s > 0 ? 0.093 : fade ? 0.225 : 0.056)
          + Math.max(0, s * resetStep) * 0.236,
        (stride * forwardStep * 0.249 - (offense ? s * 0.074 : 0)) * (1 - cut)
          + s * p.hand * (0.341 * split + 0.16 * cut * (1 - split)) - 0.27 * lift
          - s * (shot.roll * 0.88 * launch + 0.043 * land + resetStep * 0.31)
          + s * p.hand * lunge * 0.24 - s * 0.17 * retreat
          + (fade ? (kobe ? 0.318 : 0.236) * launch : pullup ? -s * 0.179 * load : 0))
      foot.position.y += stomp * Math.max(0, s * beat) * 0.32
      foot.position.z += fall * (0.37 + s * 0.16) + stomp * s * beat * 0.16
      foot.rotation.set(0.51 * stepLift + 0.84 * lift, s * 0.152, 0)
      hinge.set(s * 0.28, 0, 1)
      chain(thigh, calf, foot, 0.404, 0.403)

      upper.position.set(0.223 * s * core.scale.x, 0.487, 0).applyQuaternion(core.quaternion).add(core.position)
      const wrist = hand.position
      if (offense) {
        if (flight !== null) wrist.set(0.335 * s, y + 0.052, 0.18 - 0.175 * stride)
        else {
          wrist.set(s * (0.413 + 0.107 * cut), y + 0.19 + 0.13 * stride + 0.097 * cut, 0.32 - 0.17 * stride)
          const guide = s === p.hand ? switchAt : 1 - switchAt
          target.set(ballAnchor.x, Math.max(y - 0.064, ballAnchor.y * toLocalY + 0.173), ballAnchor.z - 0.057 + 0.117 * wrap)
          wrist.lerp(target, guide)
        }
        target.set(s < 0 ? -0.101 : 0.15, Math.max(0.8, ballAnchor.y * toLocalY - (s < 0 ? 0.15 : 0.084)), ballAnchor.z - 0.081)
        if (flight !== null) {
          target.x = lerp(target.x, s < 0 ? -0.126 : 0.353, follow)
          target.y = lerp(target.y, y + (s < 0 ? p.style === 'guard' ? 1.11 : 1.012 : 0.768), follow)
          target.z = lerp(target.z, s < 0 ? p.style === 'guard' ? 0.19 : 0.33 : 0.352, follow)
        }
        const hold = s > 0 && flight !== null ? 1 - smoothstep(elapsed, 0.15, 0.43) : set
        wrist.lerp(target, hold)
        const flick = flight !== null ? follow * (s < 0 ? (sniper ? 2.16 : 1.87) : 0.49) : 0
        hand.rotation.set(lerp(flight !== null ? -0.34 : -1.23, -2.64 + flick, hold), 0, s * (0.09 - 0.28 * hold))
        hinge.set(s * (0.57 - hold * 0.26 + 0.6 * wrap), -0.55, -0.95 + 1.68 * hold)
      } else {
        wrist.set(s * (0.71 - 0.45 * contest - 0.22 * retreat), y + 0.439 + contest * 0.584 + 0.19 * retreat,
          0.296 - retreat * 0.28)
        hand.rotation.set(-0.82 - contest * 1.9, 0, s * 0.59 * (1 - contest))
        hinge.set(s * 0.72, -0.7, -0.46)
      }
      if (intercept && s === p.hand) {
        wrist.lerp(target.set(ballAnchor.x + s * 0.04, ballAnchor.y * toLocalY + 0.05, ballAnchor.z - 0.107), lunge)
        if (kobe) hinge.set(0.54 * s, 0.32, 1)
        else hinge.set(0.89 * s, -0.32, -0.61)
        hand.rotation.set(-1.09, -0.28 * s, 0.68 * s * lunge)
      }
      if (fall) wrist.lerp(target.set(s * 0.41, 0.09, -0.47), fall)
      if (show) {
        const holding = s === p.hand
        if (sniper) {
          target.set(ballAnchor.x + s * 0.117, ballAnchor.y * toLocalY - 0.082, 0.295)
        } else if (holding) {
          target.set(ballAnchor.x + s * 0.075, ballAnchor.y * toLocalY - 0.107, ballAnchor.z + 0.063)
        } else {
          switch (p.style) {
            case 'power': target.set(s * 0.39, y + 0.32 + beat * 0.29, 0.34); break
            case 'young': target.set(s * 0.087, head.position.y - 0.051, head.position.z + 0.187); break
            case 'guard': target.set(s * 0.38, y + 0.85 + beat * 0.21, 0.24); break
            case 'handle': target.set(-s * 0.068, y + 0.38, 0.20); break
            case 'kobe': target.set(s * (0.17 + 0.05 * beat), y + 0.44, 0.25 + beat * 0.07)
          }
        }
        wrist.lerp(target, show)
        hand.rotation.x = lerp(hand.rotation.x, holding || sniper ? -2.47 : -2.1, show)
        hand.rotation.y = lerp(hand.rotation.y, -s * 0.59, show)
        hand.rotation.z = lerp(hand.rotation.z, -s * (holding || sniper ? 0.71 : 0.26), show)
        hinge.lerp(target.set(s * 0.53, -0.94, -0.7), show)
      }
      const curlFist = s !== p.hand && (p.style === 'guard' || p.style === 'power' || kobe)
      arm(part, 0.22 + (kobe ? 1.16 : 0.26) * lunge + show * (curlFist ? 1.92 : 0.49))
    }
  }

  return {
    root, ballAnchor, offset: mesh.position, animate, portrait, style, alternate, height, accent,
    dispose() {
      root.removeFromParent()
      mesh.geometry.dispose()
      mesh.skeleton.dispose()
      mesh.material.map?.dispose()
      mesh.material.dispose()
    },
  }
}
