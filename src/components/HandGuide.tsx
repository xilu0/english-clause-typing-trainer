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

type DigitProps = {
  base: Point
  tip: Point
  joint: Point
  width: number
  color?: string
}

function Digit({ base, tip, joint, width, color }: DigitProps) {
  const back = useId()
  const front = useId()
  const x = base.x - tip.x
  const y = base.y - tip.y
  const r = width / 2
  const angle = Math.atan2(-joint.x, joint.y) * 180 / Math.PI
  const arch = Math.min(r, Math.max(0, -joint.y * 0.8))
  // Both curves share a tangent at the knuckle. As the finger straightens,
  // the tangent turns from the top of the arch toward the key.
  const flat = 1 - arch / r
  const tx = arch * 0.63 - joint.x * flat * 0.36
  const ty = -arch * 0.35 - joint.y * flat * 0.36
  const archPath = `C${joint.x + tx} ${joint.y + ty} ${joint.x * flat * 0.34} ${joint.y * 0.4} 0 0`
  const fill = color ?? '#ffe1c6'
  const shade = color ?? '#e7a67c'
  const crease = Math.hypot(joint.x, joint.y) * 0.61
  return (
    <g transform={`translate(${tip.x} ${tip.y})`}>
      <linearGradient id={back} gradientUnits="userSpaceOnUse"
        x1={joint.x} y1={joint.y} x2={x} y2={y}>
        <stop stopColor={fill} />
        <stop offset=".45" stopColor={color ?? '#f2b78c'} />
        <stop offset=".91" stopColor="currentColor" />
      </linearGradient>
      <linearGradient id={front} gradientUnits="userSpaceOnUse"
        x1={joint.x} y1={joint.y} x2="0" y2="0">
        <stop stopColor={fill} stopOpacity="0" />
        <stop offset=".5" stopColor={fill} />
        <stop offset="1" stopColor={shade} />
      </linearGradient>
      <path
        d={`M${x} ${y} C${x + (joint.x - x) * flat * 0.36} ${y * 0.62}
            ${joint.x - tx} ${joint.y - ty} ${joint.x} ${joint.y}
            ${archPath}`}
        fill="none" stroke={`url(#${back})`} strokeWidth={width * 1.02} strokeLinecap="round"
      />
      <path d={`M${joint.x} ${joint.y} ${archPath}`} fill="none" stroke={`url(#${front})`}
        strokeWidth={width} strokeLinecap="round" />
      {arch > 0 && (
        <path transform={`translate(${joint.x} ${joint.y}) scale(${r})`}
          d="M-.68 -.42 Q-.3 -1 .43 -.67" stroke="white" strokeWidth=".16"
          opacity={arch / r * 0.72} strokeLinecap="round" fill="none" />
      )}
      <g transform={`rotate(${angle})`}>
        <path transform={`translate(0 ${crease}) scale(${r})`}
          d="M-.57 .04 Q0 -.28 .57 .04 M-.32 .18 Q0 .04 .32 .18"
          stroke="#985c3b" opacity=".52" strokeWidth=".075" strokeLinecap="round" fill="none" />
        <rect x={-r * 0.56} y={-r * 0.52} width={r * 1.12}
          height={r * 0.95} rx={r * 0.38} fill="white" opacity={color ? 0.12 : 0.7} />
      </g>
      {color && <circle r={r * 0.85} fill="none" stroke="white" strokeWidth={2} />}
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
  const width = Math.min(step * 0.57, row * 0.81)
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
  const wrist = -palm.x * 0.6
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
        color={i === active ? (shift ? hand[0].color : hint?.finger.color) : undefined}
      />
    )
  })
  // Keep the pressing finger visible when the hand curls over the bottom row.
  if (active >= 0) digits.push(...digits.splice(active, 1))
  return (
    <g transform={`translate(${origin.x} ${origin.y}) scale(${direction} 1) translate(${palm.x * step} ${palm.y * row})`}>
      <path
        transform={`scale(${step} ${row}) translate(-0.15 -0.36)`}
        fill="currentColor"
        d={`M-.12 2.24 Q-.09 1.77 .46 1.76 Q1.46 1.32 2.53 1.65
           C2.94 1.79 3 2.73 2.9 3.3
           C2.76 3.96 2.3 4.05 ${2.25 + wrist * 0.25} 4.86
           L${2.18 + wrist} 7 H${0.25 + wrist}
           C${0.55 + wrist * 0.25} 4.1 -.17 3.52 -.12 2.24Z`}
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
