import {
  HOOP, shotCenter, shotTime, TWO_POINT_RADIUS, canIntercept, chargeShot, defenseSkill, moveOnCourt,
  releaseShot, tryBlock, tryDash, tryDunk, tryIntercept, type Court, type CourtPlayer, type DriveMove,
} from './basketball'

type Level = 'rookie' | 'pro'
type Point = { x: number; z: number }
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

// Assist the second player with ordinary inputs only. The caller advances the shared clock.
export function createBot(level: Level, random = Math.random) {
  const pro = level === 'pro'
  const reaction = pro ? 0.13 : 0.27
  const rimReaction = pro ? 0.13 : 0.16
  const target = { x: 0, z: 0 }
  const stick = { x: 0, z: 0 }
  let lastPlayer: CourtPlayer | null = null
  let nextRead = 0
  let elapsed = 0
  let blockAfter = 0
  let gatherTime = 0
  let shootAfter = 0
  let releaseAt = 0
  let plan: 'arc' | 'pullup' | 'drive' = 'pullup'
  let wing = 1
  let move: DriveMove | undefined
  let contestFinish = false
  let interceptDelay = Infinity
  let closeTime = 0

  function defend(c: Court, dt: number) {
    const [player, bot] = c.players
    if (c.ball?.finish) {
      // React to the actual takeoff, then cut off the lane. Never warp to the rim.
      if (contestFinish && c.ball.age >= rimReaction) {
        target.x = player.x + (HOOP.x - player.x) * 0.55
        target.z = player.z + (HOOP.z - player.z) * 0.55
        if (distance(target, bot) < 0.9 && tryBlock(c, 1)) contestFinish = false
      }
      return
    }
    // 持续贴身才尝试断球，给进攻方留出变向或提前出手的时间。
    if (player.taunt && canIntercept(c, 1) && tryIntercept(c, 1)) return
    if (interceptDelay < Infinity) {
      closeTime = canIntercept(c, 1) ? closeTime + dt : 0
      if (closeTime >= interceptDelay && tryIntercept(c, 1)) return
    }
    // Read the gather animation, never the human's release time. A fake can draw a jump.
    if (!player.charging) gatherTime = 0
    else {
      if (!gatherTime) {
        blockAfter = random() < (pro ? 0.73 : 0.29)
          ? reaction + 0.16 + random() * 0.22 : Infinity
      }
      gatherTime += dt
    }
    if (nextRead <= elapsed) {
      nextRead = elapsed + reaction
      const scale = 0.85 / distance(player, HOOP)
      target.x = player.x + (HOOP.x - player.x) * scale
      target.z = player.z + (HOOP.z - player.z) * scale
    }
    if (gatherTime > blockAfter && distance(target, bot) < 0.4 && tryBlock(c, 1)) {
      blockAfter = Infinity
    }
  }

  function attack(c: Court, dt: number) {
    const [player, bot] = c.players
    if (bot.charging) {
      gatherTime += dt
      if (gatherTime >= releaseAt || c.seconds <= dt) releaseShot(c, 1, gatherTime * 1000, false)
      return
    }
    if (plan === 'drive' && tryDunk(c, 1)) return
    if (bot.dashLeft > 0 || nextRead > elapsed) return
    nextRead = elapsed + reaction
    const pressure = distance(player, bot) < 1.65
    if (elapsed >= shootAfter && (!pressure || elapsed > shootAfter + 1.2 || player.cooldown > 0.8)) {
      if (tryDunk(c, 1)) return
      if (chargeShot(c, 1)) {
        // Timing is committed at gather. A well-timed closeout still shrinks the window.
        const error = (random() * 2 - 1) * (pro ? 0.26 : 0.43)
        releaseAt = (shotCenter(c, 1) + error) * shotTime(bot) / 1000
        gatherTime = 0
      }
      return
    }
    // Skip the strong-side defender, then attack the opening rather than dribbling in place.
    const arc = plan === 'arc'
    if (move && (pressure || plan === 'drive' || bot.style === 'young') && elapsed > 0.26) {
      const direction = Math.abs(bot.x) > 1.8 ? -Math.sign(bot.x) : bot.x < player.x ? -1 : 1
      if (tryDash(c, 1, { x: direction, z: arc ? 0.52 : -0.45 }, move)) {
        wing = direction
        move = pro && plan === 'drive' && move === 'cross' ? 'between' : undefined
      }
    }
    if (pressure && Math.abs(bot.x) > 2.5 && Math.abs(player.x - bot.x) < 0.8) wing = -Math.sign(bot.x)
    target.x = wing * (arc ? 2.05 : plan === 'drive' ? 0.65 : 2.7)
    target.z = arc ? HOOP.z + TWO_POINT_RADIUS + 0.25 : plan === 'drive' ? -4.6 : -3.5
    if (pressure && Math.abs(player.x - bot.x) < 0.8) target.z = bot.z
  }

  return (c: Court, dt: number) => {
    if (c.mode !== 'duel' || c.finished || dt <= 0) return
    const [player, bot] = c.players
    // The simulation creates fresh players on every possession (including clock violations).
    if (lastPlayer !== bot) {
      lastPlayer = bot
      elapsed = gatherTime = closeTime = 0
      nextRead = reaction
      blockAfter = Infinity
      target.x = bot.x
      target.z = bot.z
      if (c.turn === 1) {
        wing = random() < (player.x > bot.x ? 0.75 : 0.25) ? -1 : 1
        plan = random() < (c.scores[0] > c.scores[1] ? 0.66 : 0.37) ? 'arc'
          : random() < (pro ? 0.7 : 0.52) ? 'drive' : 'pullup'
        if (bot.style === 'kobe' && plan === 'drive') plan = 'pullup'
        shootAfter = (plan === 'drive' ? 2.7 : 1.45) + random() * 0.95
        move = undefined
        if (bot.style === 'young') move = 'cross'
        else if (plan === 'drive' || random() < (pro ? 0.92 : 0.42)) {
          const roll = random()
          move = plan === 'arc' ? 'dash' : roll < 0.35 ? 'cross' : roll < 0.7 ? 'between' : 'behind'
        }
      } else {
        contestFinish = random() < (pro ? 0.74 : 0.25)
        interceptDelay = defenseSkill(c, 1) && random() < (pro ? 0.85 : 0.45)
          ? reaction * 2 + random() * 0.18 : Infinity
      }
    }
    elapsed += dt
    const contesting = c.turn === 0 && c.ball?.finish && !c.result
    if (!c.ball || contesting) {
      if (c.turn === 1) attack(c, dt)
      else defend(c, dt)
    }
    // Slow down into the target so the player doesn't jitter around it on low frame rates.
    const scale = c.ball && !contesting ? 0 : (pro ? 1 : 0.74) / Math.max(distance(bot, target), 0.27, dt * 4.15)
    stick.x = (target.x - bot.x) * scale
    stick.z = (target.z - bot.z) * scale
    moveOnCourt(c, 1, stick, dt, false)
  }
}
