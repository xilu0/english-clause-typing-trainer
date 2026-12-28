export type Point = { x: number; y: number }
export type Pose = { palm: Point; tips: Point[] }

// Positions relative to the little finger's home key, measured in key and row spacing.
// The right hand mirrors these coordinates.
export const knuckles = [
  { x: 0.16, y: 2.19, width: 0.87, lift: 0.54 },
  { x: 0.95, y: 2.06, width: 0.96, lift: 0.71 },
  { x: 1.73, y: 1.96, width: 1, lift: 0.82 },
  { x: 2.5, y: 2.07, width: 1, lift: 0.68 },
  { x: 2.21, y: 3.35, width: 1.14, lift: 0 },
]

// Project the raised knuckle toward the top of the keyboard. As the
// fingertip reaches farther, the joints open and the arch gets lower.
export function fingerJoint(i: number, tip: Point, aspect: number): Point {
  const base = knuckles[i]
  if (i === thumb) return { x: (base.x - tip.x) * 0.44, y: (base.y - tip.y) * 0.35 }
  const rest = Math.hypot((base.x - i) * aspect, base.y)
  const reach = Math.hypot((base.x - tip.x) * aspect, base.y - tip.y)
  const sideways = Math.abs(tip.x - i)
  const extension = Math.min(1, Math.max(0, (reach / rest - 1.08) / 0.16, (sideways - 0.42) * 1.4))
  const curl = 1 - extension
  return {
    x: (base.x - tip.x) * (0.1 + 0.24 * extension) - 0.28 * curl,
    y: (base.y - tip.y) * 0.35 * extension - base.lift * curl,
  }
}

const indexFinger = 3
export const thumb = 4

export function handPose(
  homeKeys: Point[],
  active: number,
  key: Point | undefined,
  aspect: number,
): Pose {
  // Space is two rows below home. Rest just inside the index finger.
  const home = [...homeKeys, { x: 3.6, y: 2 }]
  if (!key || active < 0) return { palm: { x: 0, y: 0 }, tips: home }

  const dx = key.x - home[active].x
  const dy = key.y - home[active].y
  const base = knuckles[active]
  const palm = {
    x: dx * (active === thumb ? 0.2 : 0.48),
    y: dy * (dy < 0 ? 0.6 : 0.45),
  }

  // Fingers can straighten from a curled rest. Move the wrist for any extra reach.
  // Convert both axes to row units. Desktop keys are wider than they are tall.
  const reach = Math.hypot((base.x - home[active].x) * aspect, base.y - home[active].y) * 1.24
  const x = key.x - base.x - palm.x
  const y = key.y - base.y - palm.y
  const distance = Math.hypot(x * aspect, y)
  if (distance > reach) {
    palm.x += x * (1 - reach / distance)
    palm.y += y * (1 - reach / distance)
  }

  const tips = home.map((point, i) => {
    if (i === active) return key
    if (i === thumb) {
      // Let the thumb slide along Space, keeping clear of the opposite hand.
      const slide = palm.x * 0.88 - Math.min(0, palm.y) * 0.15
      const lower = active === indexFinger && dy > 0
      return {
        x: Math.min(4.43, point.x + slide + (lower ? 0.23 : 0)),
        y: point.y + (lower ? 0.22 : 0),
      }
    }
    return { x: point.x + palm.x * 0.81, y: point.y + Math.max(-1.24, palm.y * 0.85) }
  })
  return { palm, tips }
}

export function interpolatePose(from: Pose, to: Pose, t: number): Pose {
  const mix = (a: Point, b: Point) => ({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  })
  return {
    palm: mix(from.palm, to.palm),
    tips: from.tips.map((tip, i) => mix(tip, to.tips[i])),
  }
}
