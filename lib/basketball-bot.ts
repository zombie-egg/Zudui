import {
  HOOP, SHOT_CENTER, SHOT_MS, TWO_POINT_RADIUS, chargeShot, moveOnCourt,
  releaseShot, tryBlock, tryDash, type Court, type CourtPlayer,
} from './basketball'

type Level = 'rookie' | 'pro'
type Point = { x: number; z: number }
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

// Assist the second player with ordinary inputs only. The caller advances the shared clock.
export function createBot(level: Level, random = Math.random) {
  const pro = level === 'pro'
  const reaction = pro ? 0.13 : 0.27
  const target = { x: 0, z: 0 }
  const stick = { x: 0, z: 0 }
  let lastPlayer: CourtPlayer | null = null
  let nextRead = 0
  let elapsed = 0
  let blockAfter = 0
  let gatherTime = 0
  let shootAfter = 0
  let releaseAt = 0
  let arc = false
  let wing = 1
  let dashPlanned = false

  function defend(c: Court, dt: number) {
    const [player, bot] = c.players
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
    if (bot.dashLeft > 0 || nextRead > elapsed) return
    nextRead = elapsed + reaction
    const pressure = distance(player, bot) < 1.65
    if (elapsed >= shootAfter && (!pressure || elapsed > shootAfter + 1.2 || player.cooldown > 0.8)) {
      if (chargeShot(c, 1)) {
        // Timing is committed at gather. A well-timed closeout still shrinks the window.
        const error = (random() * 2 - 1) * (pro ? 0.26 : 0.43)
        releaseAt = (SHOT_CENTER + error) * SHOT_MS / 1000
        gatherTime = 0
      }
      return
    }
    // Drive either wing, pull up from mid-range, or step behind the arc.
    if (pressure && dashPlanned && elapsed > 0.26) {
      const direction = Math.abs(bot.x) > 1.8 ? -Math.sign(bot.x) : bot.x < player.x ? -1 : 1
      if (tryDash(c, 1, { x: direction, z: arc ? 0.52 : -0.45 })) {
        wing = direction
        dashPlanned = false
      }
    }
    if (pressure && Math.abs(bot.x) > 2.5 && Math.abs(player.x - bot.x) < 0.8) wing = -Math.sign(bot.x)
    target.x = wing * (arc ? 2.05 : 2.7)
    target.z = arc ? HOOP.z + TWO_POINT_RADIUS + 0.25 : -3.5
    if (pressure && Math.abs(player.x - bot.x) < 0.8) target.z = bot.z
  }

  return (c: Court, dt: number) => {
    if (c.mode !== 'duel' || c.finished || dt <= 0) return
    const [player, bot] = c.players
    // The simulation creates fresh players on every possession (including clock violations).
    if (lastPlayer !== bot) {
      lastPlayer = bot
      elapsed = gatherTime = 0
      nextRead = reaction
      blockAfter = Infinity
      target.x = bot.x
      target.z = bot.z
      if (c.turn === 1) {
        wing = random() < (player.x > bot.x ? 0.75 : 0.25) ? -1 : 1
        arc = random() < (c.scores[0] > c.scores[1] ? 0.66 : 0.37)
        shootAfter = 1.45 + random() * 0.95
        dashPlanned = random() < (pro ? 0.92 : 0.42)
      }
    }
    elapsed += dt
    if (!c.ball) {
      if (c.turn === 1) attack(c, dt)
      else defend(c, dt)
    }
    // Slow down into the target so the player doesn't jitter around it on low frame rates.
    const scale = c.ball ? 0 : (pro ? 1 : 0.74) / Math.max(distance(bot, target), 0.27, dt * 4.15)
    stick.x = (target.x - bot.x) * scale
    stick.z = (target.z - bot.z) * scale
    moveOnCourt(c, 1, stick, dt, false)
  }
}
