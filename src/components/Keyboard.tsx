import {
  Keyboard as KeyboardIcon,
  ChevronDown,
  ChevronUp,
  KeyboardMusic,
} from 'lucide-react'
const rows = [
  [
    '`',
    '1',
    '2',
    '3',
    '4',
    '5',
    '6',
    '7',
    '8',
    '9',
    '0',
    '-',
    '=',
    'Backspace',
  ],
  ['Tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\'],
  ['Caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", 'Enter'],
  ['Shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', 'Shift'],
  ['Ctrl', 'Meta', 'Alt', 'Space', 'Alt', 'Meta', 'Ctrl'],
]
const fingers = [
  ['左小指', '`1QAZ', '#a58cce'],
  ['左无名指', '2WSX', '#df98a7'],
  ['左中指', '3EDC', '#e6ae72'],
  ['左食指', '45RTFGVB', '#97ae7e'],
  ['右食指', '67YUHJNM', '#7aafaa'],
  ['右中指', '8IK,', '#87a6cc'],
  ['右无名指', '9OL.', '#9494c3'],
  ['右小指', "0-=P[]\\;'/", '#b392b9'],
  ['拇指', ' ', '#a4a6a7'],
]
const shifted = '~!@#$%^&*()_+{}|:"<>?'
const bases = "`1234567890-=[]\\;',./"
export function Keyboard({
  target,
  open,
  toggle,
}: {
  target?: string
  open: boolean
  toggle: () => void
}) {
  const shift = !!target && (/[A-Z]/.test(target) || shifted.includes(target))
  const base =
    target &&
    (shifted.includes(target)
      ? bases[shifted.indexOf(target)]
      : target.toUpperCase())
  const finger = fingers.find((f) => base && f[1].includes(base))
  const label = base === ' ' ? 'Space' : base
  const shiftSide = finger?.[0].startsWith('左') ? 1 : 0
  return (
    <section className="panel keyboard-panel">
      <div className="section-line">
        <h2>
          <KeyboardIcon size={19} /> 指法键盘
        </h2>
        <button className="text-btn" onClick={toggle}>
          {open ? '收起键盘' : '展开键盘'}
          {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
      </div>
      {open && (
        <>
          <div className="keyboard-scroll">
            <div className="keybed" aria-label="ANSI QWERTY">
              {rows.map((row, r) => (
                <div className="keyrow" key={r}>
                  {row.map((key, k) => {
                    const activeShift =
                      key === 'Shift' &&
                      shift &&
                      (k === 0 ? 0 : 1) === shiftSide
                    const group = fingers.find(
                      (f) => key.length === 1 && f[1].includes(key),
                    )
                    const weight =
                      key === 'Space'
                        ? 7
                        : key === 'Shift'
                          ? k
                            ? 2.75
                            : 2.25
                          : key === 'Backspace' || key === 'Enter'
                            ? 2
                            : key === 'Caps'
                              ? 1.75
                              : ['Tab', '\\'].includes(key)
                                ? 1.5
                                : ['Ctrl', 'Meta', 'Alt'].includes(key)
                                  ? 1.3
                                  : 1
                    return (
                      <div
                        key={k}
                        className={
                          'key ' +
                          (key === label || activeShift ? ' lit' : '') +
                          (key.length > 1 ? ' special' : '')
                        }
                        style={{ flexGrow: weight }}
                      >
                        <span>
                          {key === 'Meta'
                            ? '⌘'
                            : key === 'Space'
                              ? 'space'
                              : key}
                        </span>
                        {group && <i style={{ background: group[2] }} />}
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
          <div className="finger-line">
            <KeyboardMusic size={15} />
            {finger ? (
              <>
                下一键 <b>{label}</b>
                <span>·</span>
                {finger[0]}
                {shift && ' + ' + (shiftSide ? '右' : '左') + ' Shift'}
              </>
            ) : (
              '等待输入'
            )}
          </div>
          <div className="finger-legend">
            {fingers.map(([name, , color]) => (
              <span key={name}>
                <i style={{ background: color }} />
                {name}
              </span>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
