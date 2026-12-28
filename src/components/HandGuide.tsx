import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { fingers, type Hint } from '../fingering'
import { fingerJoint, handPose, interpolatePose, knuckles, thumb, type Point, type Pose } from '../handPose'

type Centers = Record<string, Point>

function useKeyCenters() {
  const svg = useRef<SVGSVGElement>(null)
  const [centers, setCenters] = useState<Centers>()
  useLayoutEffect(() => {
    const bed = svg.current!.parentElement!
    function measure() {
      const keys: Centers = {}
      // Use layout offsets so the pressed key's CSS transform has no effect.
      bed.querySelectorAll<HTMLElement>('[data-key]').forEach(key => {
        keys[key.dataset.key!] = {
          x: key.offsetLeft + key.offsetWidth / 2,
          y: key.offsetTop + key.offsetHeight / 2,
        }
      })
      setCenters(keys)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(bed)
    return () => observer.disconnect()
  }, [])
  return { svg, centers }
}

function useMovingHand(target: Pose) {
  const [pose, setPose] = useState(target)
  const current = useRef(target)
  useLayoutEffect(() => {
    const from = current.current
    if (from === target) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      current.current = target
      setPose(target)
      return
    }
    const start = performance.now()
    let frame: number
    function move(now: number) {
      const t = Math.min(1, Math.max(0, now - start) / 150)
      current.current = t === 1 ? target : interpolatePose(from, target, t * t * (3 - 2 * t))
      setPose(current.current)
      if (t < 1) frame = requestAnimationFrame(move)
    }
    frame = requestAnimationFrame(move)
    return () => cancelAnimationFrame(frame)
  }, [target])
  return pose
}

function taperedDigitPath(base: Point, tip: Point, rBase: number, rTip: number, curveOffset: number) {
  const dx = tip.x - base.x
  const dy = tip.y - base.y
  const len = Math.hypot(dx, dy) || 1
  const ux = dx / len
  const uy = dy / len
  // Perpendicular vector pointing smoothly outward from the finger spine.
  const nx = -uy
  const ny = ux

  const samples = 10
  const left: Point[] = []
  const right: Point[] = []

  for (let i = 0; i <= samples; i++) {
    const t = i / samples
    // Gentle organic S/arc bend along the centerline, zero at endpoints.
    const bend = Math.sin(t * Math.PI) * curveOffset
    const cx = base.x + dx * t + nx * bend
    const cy = base.y + dy * t + ny * bend
    // Slight knuckle fullness near base, tapering smoothly toward tip.
    const r = rBase + (rTip - rBase) * Math.pow(t, 0.88)
    left.push({ x: cx + nx * r, y: cy + ny * r })
    right.push({ x: cx - nx * r, y: cy - ny * r })
  }

  const fmt = (p: Point) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`
  const tipCap = `A ${rTip.toFixed(2)} ${rTip.toFixed(2)} 0 0 0 ${fmt(right[samples])}`
  const baseCap = `A ${rBase.toFixed(2)} ${rBase.toFixed(2)} 0 0 0 ${fmt(left[0])}`

  return [
    `M ${fmt(left[0])}`,
    ...left.slice(1).map(p => `L ${fmt(p)}`),
    tipCap,
    ...right.slice(0, -1).reverse().map(p => `L ${fmt(p)}`),
    baseCap,
    'Z',
  ].join(' ')
}

type DigitProps = {
  base: Point
  tip: Point
  joint: Point
  width: number
  isThumb: boolean
  color?: string
}

function Digit({ base, tip, joint, width, isThumb, color }: DigitProps) {
  const gradId = useId()
  const rBase = (width / 2) * (isThumb ? 1.06 : 1.02)
  const rTip = (width / 2) * (isThumb ? 0.84 : 0.78)
  const dx = tip.x - base.x
  const dy = tip.y - base.y
  const len = Math.hypot(dx, dy) || 1
  const ux = dx / len
  const uy = dy / len
  const nx = -uy
  const ny = ux
  const angle = Math.atan2(dy, dx) * (180 / Math.PI) + 90

  // Curl factor derived from joint elevation: higher when resting/curled, lower when reaching.
  const curl = isThumb ? 0 : Math.min(1, Math.max(0, -joint.y / (width * 1.1)))
  const curveOffset = isThumb ? width * 0.08 : -width * 0.09 * curl

  const d = taperedDigitPath(base, tip, rBase, rTip, curveOffset)

  // Minimalist joint indicator arc along the finger midline (gives subtle depth cue).
  const jt = 0.56 - curl * 0.06
  const jBend = Math.sin(jt * Math.PI) * curveOffset
  const jx = base.x + dx * jt + nx * jBend
  const jy = base.y + dy * jt + ny * jBend
  const jr = rBase + (rTip - rBase) * Math.pow(jt, 0.88)

  // Tip center accent (subtle capsule outline, no heavy fleshy nail).
  const tipArcW = rTip * 0.62

  return (
    <g className={color ? 'hand-digit active' : 'hand-digit'}>
      <defs>
        <linearGradient
          id={gradId}
          gradientUnits="userSpaceOnUse"
          x1={base.x}
          y1={base.y}
          x2={tip.x}
          y2={tip.y}
        >
          {color ? (
            <>
              <stop offset="0%" stopColor={color} stopOpacity="0.16" />
              <stop offset="55%" stopColor={color} stopOpacity="0.30" />
              <stop offset="100%" stopColor={color} stopOpacity="0.10" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="var(--hand-fill-base)" />
              <stop offset="100%" stopColor="var(--hand-fill-tip)" />
            </>
          )}
        </linearGradient>
      </defs>

      <path
        d={d}
        fill={`url(#${gradId})`}
        stroke={color ?? 'var(--hand-stroke)'}
        strokeWidth={color ? 1.5 : 1.1}
        strokeOpacity={color ? 0.88 : 1}
        strokeLinejoin="round"
      />

      {!isThumb && (
        <g transform={`translate(${jx.toFixed(2)} ${jy.toFixed(2)}) rotate(${angle.toFixed(1)})`}>
          <path
            d={`M ${(-jr * 0.52).toFixed(2)} 0 Q 0 ${(-jr * (0.18 + curl * 0.22)).toFixed(2)} ${(jr * 0.52).toFixed(2)} 0`}
            fill="none"
            stroke={color ?? 'var(--hand-detail)'}
            strokeOpacity={color ? 0.48 : 0.45}
            strokeWidth={1}
            strokeLinecap="round"
          />
        </g>
      )}

      {color ? (
        <g transform={`translate(${tip.x.toFixed(2)} ${tip.y.toFixed(2)})`}>
          <circle
            r={rTip * 0.92}
            fill="none"
            stroke={color}
            strokeWidth={1.6}
            strokeOpacity={0.92}
          />
          <circle
            r={rTip * 0.78}
            fill="none"
            stroke="white"
            strokeWidth={1}
            strokeOpacity={0.75}
          />
        </g>
      ) : (
        <g transform={`translate(${tip.x.toFixed(2)} ${tip.y.toFixed(2)}) rotate(${angle.toFixed(1)})`}>
          <path
            d={`M ${(-tipArcW).toFixed(2)} ${(rTip * 0.12).toFixed(2)} A ${tipArcW.toFixed(2)} ${(rTip * 0.58).toFixed(2)} 0 0 1 ${tipArcW.toFixed(2)} ${(rTip * 0.12).toFixed(2)}`}
            fill="none"
            stroke="var(--hand-detail)"
            strokeWidth={0.95}
            strokeOpacity={0.34}
            strokeLinecap="round"
          />
        </g>
      )}
    </g>
  )
}

const hands = {
  left: fingers.filter(f => f.side === 'left'),
  right: fingers.filter(f => f.side === 'right' && f.home !== 'Space').reverse(),
}

function Hand({ centers, hint, left }: { centers: Centers; hint: Hint; left: boolean }) {
  // Both palms use the same coordinates, from little finger to thumb.
  const side = left ? 'left' : 'right'
  const direction = left ? 1 : -1
  const origin = centers[left ? 'A' : ';']
  const step = Math.abs(centers[left ? 'F' : 'J'].x - origin.x) / 3
  const row = (centers.Space.y - origin.y) / 2
  const width = Math.min(step * 0.54, row * 0.78)
  const hand = hands[side]
  const shift = hint?.shift === (left ? 'ShiftLeft' : 'ShiftRight')
  const key = shift ? hint.shift : hint?.finger.side === side ? hint.key : undefined
  const active = shift ? 0 : key === 'Space' ? thumb : hand.findIndex(f => f === hint?.finger)
  const target = useMemo(() => {
    const local = (point: Point) => ({
      x: direction * (point.x - origin.x) / step,
      y: (point.y - origin.y) / row,
    })
    const home = hand.map(finger => local(centers[finger.home]))
    return handPose(home, active, key ? local(centers[key]) : undefined, step / row)
  }, [active, centers, direction, hand, key, origin, row, step])
  const { palm, tips } = useMovingHand(target)
  const wrist = -palm.x * 0.55
  const palmGradId = useId()

  const digits = tips.map((point, i) => {
    const tip = { x: point.x - palm.x, y: point.y - palm.y }
    const base = knuckles[i]
    const joint = fingerJoint(i, tip, step / row)
    return (
      <Digit
        key={i}
        base={{ x: (base.x - 0.15) * step, y: (base.y - 0.36) * row }}
        tip={{ x: tip.x * step, y: tip.y * row }}
        joint={{ x: joint.x * step, y: joint.y * row }}
        width={width * base.width}
        isThumb={i === thumb}
        color={i === active ? (shift ? hand[0].color : hint?.finger.color) : undefined}
      />
    )
  })
  // Keep the pressing finger visible when the hand curls over the bottom row.
  if (active >= 0) digits.push(...digits.splice(active, 1))

  const palmPath = `M-.14 2.28
    Q-.10 1.76 .46 1.72
    Q1.48 1.38 2.52 1.66
    C2.90 1.78 2.98 2.66 2.86 3.24
    C2.72 3.88 2.26 4.02 ${2.22 + wrist * 0.25} 4.86
    L${2.14 + wrist} 6.9
    H${0.28 + wrist}
    C${0.56 + wrist * 0.25} 4.08 -.18 3.48 -.14 2.28Z`

  return (
    <g transform={`translate(${origin.x} ${origin.y}) scale(${direction} 1) translate(${palm.x * step} ${palm.y * row})`}>
      <defs>
        <linearGradient id={palmGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--hand-fill-tip)" />
          <stop offset="65%" stopColor="var(--hand-fill-base)" />
          <stop offset="100%" stopColor="var(--hand-fill-wrist)" />
        </linearGradient>
      </defs>
      <path
        transform={`scale(${step} ${row}) translate(-0.15 -0.36)`}
        fill={`url(#${palmGradId})`}
        stroke="var(--hand-stroke)"
        strokeWidth={1.1}
        vectorEffect="non-scaling-stroke"
        d={palmPath}
      />
      {digits}
    </g>
  )
}

export function HandGuide({ hint }: { hint: Hint }) {
  const { svg, centers } = useKeyCenters()
  return (
    <svg ref={svg} className="hand-guide" aria-hidden="true">
      {centers && (
        <g className="hand-shapes">
          <Hand centers={centers} hint={hint} left />
          <Hand centers={centers} hint={hint} left={false} />
        </g>
      )}
    </svg>
  )
}
