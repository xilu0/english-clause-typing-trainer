import {
  Keyboard as KeyboardIcon,
  ChevronDown,
  ChevronUp,
  KeyboardMusic,
  Hand,
} from 'lucide-react'
import { fingers, fingering } from '../fingering'
import { HandGuide } from './HandGuide'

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

export function Keyboard({
  target,
  open,
  toggle,
  handGuide,
  toggleHands,
}: {
  target?: string
  open: boolean
  toggle: () => void
  handGuide: boolean
  toggleHands: () => void
}) {
  const hint = fingering(target)
  return (
    <section className="panel keyboard-panel">
      <div className="section-line">
        <h2>
          <KeyboardIcon size={19} /> 指法键盘
        </h2>
        {open && (
          <button className="text-btn hand-toggle" onClick={toggleHands}>
            <Hand size={15} />
            {handGuide ? '隐藏手势' : '显示手势'}
          </button>
        )}
        <button className="text-btn" onClick={toggle}>
          {open ? '收起键盘' : '展开键盘'}
          {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
      </div>
      {open && (
        <>
          <div className="keyboard-scroll">
            <div className={handGuide ? 'keybed with-hands' : 'keybed'} aria-label="ANSI QWERTY">
              {rows.map((row, r) => (
                <div className="keyrow" key={r}>
                  {row.map((key, k) => {
                    const id = key === 'Shift' ? (k === 0 ? 'ShiftLeft' : 'ShiftRight') : key
                    const group = key.length === 1 && fingers.find(f => f.keys.includes(key))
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
                        data-key={id}
                        className={
                          'key ' +
                          (id === hint?.key || id === hint?.shift ? ' lit' : '') +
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
                        {group && <i style={{ background: group.color }} />}
                      </div>
                    )
                  })}
                </div>
              ))}
              {handGuide && <HandGuide hint={hint} />}
            </div>
          </div>
          <div className="finger-line">
            <KeyboardMusic size={15} />
            {hint ? (
              <>
                下一键 <b>{hint.key}</b>
                <span>·</span>
                {hint.finger.name}
                {hint.shift && (hint.shift === 'ShiftRight' ? ' + 右 Shift' : ' + 左 Shift')}
              </>
            ) : (
              '等待输入'
            )}
          </div>
          <div className="finger-legend">
            {fingers.map(({ name, color }) => (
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
