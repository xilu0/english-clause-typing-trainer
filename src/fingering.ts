export const fingers = [
  { name: '左小指', side: 'left', home: 'A', keys: '`1QAZ', color: '#a58cce' },
  { name: '左无名指', side: 'left', home: 'S', keys: '2WSX', color: '#df98a7' },
  { name: '左中指', side: 'left', home: 'D', keys: '3EDC', color: '#e6ae72' },
  { name: '左食指', side: 'left', home: 'F', keys: '45RTFGVB', color: '#97ae7e' },
  { name: '右食指', side: 'right', home: 'J', keys: '67YUHJNM', color: '#7aafaa' },
  { name: '右中指', side: 'right', home: 'K', keys: '8IK,', color: '#87a6cc' },
  { name: '右无名指', side: 'right', home: 'L', keys: '9OL.', color: '#9494c3' },
  { name: '右小指', side: 'right', home: ';', keys: "0-=P[]\\;'/", color: '#b392b9' },
  { name: '右拇指', side: 'right', home: 'Space', keys: ' ', color: '#a4a6a7' },
] as const

export type Hint = {
  key: string
  finger: typeof fingers[number]
  shift?: 'ShiftLeft' | 'ShiftRight'
} | undefined

const shifted = '~!@#$%^&*()_+{}|:"<>?'
const bases = "`1234567890-=[]\\;',./"

export function fingering(target?: string): Hint {
  if (target?.length !== 1) return
  const index = shifted.indexOf(target)
  const base = index < 0 ? target.toUpperCase() : bases[index]
  const finger = fingers.find(f => f.keys.includes(base))
  if (!finger) return

  const shift = index >= 0 || /[A-Z]/.test(target)
  const opposite = finger.side === 'left' ? 'ShiftRight' : 'ShiftLeft'
  return { key: base === ' ' ? 'Space' : base, finger, shift: shift ? opposite : undefined }
}
