import { useId, useLayoutEffect, useRef, useState } from 'react'
import { fingers, type Hint } from '../fingering'

type Point = { x: number; y: number }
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

function useMovingTip(x: number, y: number) {
  const [tip, setTip] = useState({ x, y })
  const current = useRef(tip)
  useLayoutEffect(() => {
    const from = current.current
    if (x === from.x && y === from.y) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      current.current = { x, y }
      setTip(current.current)
      return
    }
    const start = performance.now()
    let frame: number
    function move(now: number) {
      const t = Math.min(1, Math.max(0, now - start) / 120)
      const ease = 1 - (1 - t) ** 3
      current.current = {
        x: from.x + (x - from.x) * ease,
        y: from.y + (y - from.y) * ease,
      }
      setTip(current.current)
      if (t < 1) frame = requestAnimationFrame(move)
    }
    frame = requestAnimationFrame(move)
    return () => cancelAnimationFrame(frame)
  }, [x, y])
  return tip
}

type DigitProps = {
  base: Point
  target: Point
  width: number
  color?: string
}

function Digit({ base, target, width, color }: DigitProps) {
  const gradient = useId()
  const tip = useMovingTip(target.x, target.y)
  const dx = tip.x - base.x
  const dy = tip.y - base.y
  const length = Math.hypot(dx, dy)
  const angle = Math.atan2(dx, -dy) * 180 / Math.PI
  const bend = Math.max(-width * 0.4, Math.min(width * 0.4, -dx * 0.18))
  const r = width / 2
  const root = r * 1.2
  const mid = length / 2
  // Draw along the finger's own axis. The fingertip stays on the key as the joint bends.
  return (
    <g transform={`translate(${tip.x} ${tip.y}) rotate(${angle})`}>
      {color && (
        <linearGradient id={gradient} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={length + root}>
          <stop offset=".5" stopColor={color} />
          <stop offset="1" stopColor="currentColor" />
        </linearGradient>
      )}
      <path
        d={`M${-r} 0 A${r} ${r} 0 0 1 ${r} 0
            Q${root + 2 * bend} ${mid} ${root} ${length}
            A${root} ${root} 0 0 1 ${-root} ${length}
            Q${-root + 2 * bend} ${mid} ${-r} 0Z`}
        fill={color ? `url(#${gradient})` : 'currentColor'}
      />
      {color ? (
        <circle r={r * 0.85} fill="white" fillOpacity=".24" stroke="white" strokeWidth={2} />
      ) : (
        <rect x={-r * 0.62} y={-r * 0.68} width={r * 1.24}
          height={r * 1.28} rx={r * 0.48} fill="white" opacity=".68" />
      )}
      <path
        d={`M${bend - r * 0.45} ${mid} q${r * 0.45} -3 ${r * 0.9} 0
            m${-r * 0.68} 2.5 q${r * 0.23} -1 ${r * 0.46} 0`}
        fill="none" stroke="#956851" opacity=".48" strokeLinecap="round"
      />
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
  const width = Math.min(step * 0.64, row * 0.84)
  const hand = hands[side]
  const digits: (DigitProps & { home: string })[] = hand.map((finger, i) => {
    const shift = i === 0 && hint?.shift === (left ? 'ShiftLeft' : 'ShiftRight')
    const key = shift ? hint.shift : hint?.finger === finger ? hint.key : undefined
    const center = centers[key ?? finger.home]
    return {
      home: finger.home,
      base: { x: [0.4, 1.14, 1.9, 2.76][i] * step, y: [2.24, 1.97, 2, 2.12][i] * row },
      target: { x: direction * (center.x - origin.x), y: center.y - origin.y },
      width: width * [0.88, 0.96, 1, 1][i],
      color: key ? finger.color : undefined,
    }
  })
  const space = hint?.key === 'Space' && !left
  digits.push({
    home: 'Space',
    base: { x: 2.59 * step, y: 3.24 * row },
    target: space
      ? { x: origin.x - centers.Space.x, y: centers.Space.y - origin.y }
      : { x: step * 3.68, y: row * 2.67 },
    width: width * 1.14,
    color: space ? hint.finger.color : undefined,
  })
  // Paint the active finger last when neighboring fingers overlap.
  digits.sort((a, b) => Number(!!a.color) - Number(!!b.color))
  return (
    <g transform={`translate(${origin.x} ${origin.y}) scale(${direction} 1)`}>
      <path
        transform={`scale(${step} ${row})`}
        fill="currentColor"
        d="M.09 2.26 Q.14 1.83 .6 1.73 Q1.5 1.32 2.62 1.6
           C3.15 1.73 2.9 2.44 3.22 2.48 L3.1 3.24 Q3.06 3.65 2.62 4.2
           L.63 4.2 C.66 3.42 .04 3.2 .09 2.26Z"
      />
      {digits.map(({ home, ...digit }) => <Digit key={home} {...digit} />)}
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
