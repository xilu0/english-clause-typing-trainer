import { useEffect, useReducer, useRef, useState, type RefObject } from 'react'
import {
  BriefcaseBusiness, ChevronRight, CircleCheck, Eye, EyeOff, Keyboard as Keys,
  Layers3, Lightbulb, ListFilter, MessagesSquare, RotateCcw,
} from 'lucide-react'
import phrases from '../data/phrases.json'
import { phraseDisplay, phraseReducer, phraseTarget, restorePhrases, selectPhrases, type Scene } from '../phrases'
import type { Settings } from '../model'
import { typingSound } from '../services/typing-sound'
import { Keyboard } from './Keyboard'

const scenes = [
  ['all', '全部', Layers3],
  ['work', '职场与 DevOps', BriefcaseBusiness],
  ['daily', '日常口语', MessagesSquare],
  ['review', '待复习', RotateCcw],
] as const
const categories: Record<string, string> = { work: '职场沟通', devops: 'DevOps', daily: '日常口语' }
const modes = [['guided', '语境跟打', Keys], ['recall', '挖空回忆', Eye]] as const

function load(key: string) {
  try {
    return restorePhrases(localStorage.getItem(key))
  } catch {
    return restorePhrases(null)
  }
}

export default function PhrasePractice({ field, storageKey, settings, toggleKeyboard, paused }: {
  field: RefObject<HTMLInputElement | null>
  storageKey: string
  settings: Settings
  toggleKeyboard: () => void
  paused: boolean
}) {
  const [state, dispatch] = useReducer(phraseReducer, storageKey, load)
  const [saveFailed, setSaveFailed] = useState(false)
  const allButton = useRef<HTMLButtonElement>(null)
  const { scene, mode, results, current, typed, hint } = state
  const recall = mode === 'recall'
  const item = phrases.find(p => p.phrase === current)
  const target = item ? phraseTarget(item, mode) : ''
  const display = phraseDisplay(state, target)
  const done = !!item && typed === target
  const bad = state.rejected || !target.startsWith(typed)
  const result = results[current]
  const mastered = Object.values(results).filter(r => r.status === 'mastered').length
  const pool = selectPhrases(scene, results)
  const focus = () => (field.current ?? allButton.current)?.focus({ preventScroll: true })
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state))
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }, [storageKey, state])
  useEffect(() => {
    if (!paused) focus()
  }, [current, mode, scene, paused])

  function changeScene(next: Scene) {
    if (next !== scene) dispatch({ type: 'scene', scene: next })
    focus()
  }
  function reset() {
    dispatch({ type: 'reset' })
    focus()
  }
  function advance() {
    dispatch({ type: 'next' })
    focus()
  }
  function toggleHint() {
    dispatch({ type: 'hint', hint: !recall ? 'tip' : hint === 'answer' ? 'none' : 'initials' })
    focus()
  }
  function toggleAnswer() {
    dispatch({ type: 'hint', hint: 'answer' })
    focus()
  }
  function feedback() {
    if (done) return state.needsReview ? '已完成 · 待复习' : '已完成 · 已掌握'
    if (bad) return state.rejected ? '请重新输入当前字符' : '请按退格键修正'
    if (hint === 'answer') return '已加入待复习'
    return typed ? '正在练习' : '等待输入'
  }
  function letter(index: number) {
    const input = typed[index]
    let cls = ''
    if (input) cls = input === target[index] ? 'correct' : 'wrong'
    else if (index === typed.length) cls = state.rejected ? 'cursor wrong' : 'cursor'
    return <span key={index} className={cls}>{display[index]}</span>
  }
  const start = item?.example.indexOf(current) ?? 0
  const before = item?.example.slice(0, start) ?? ''
  const after = item?.example.slice(start + current.length) ?? ''
  return (
    <div className="workspace phrases">
      <aside>
        <div className="section-line side-heading">
          <h2><ListFilter size={18} />练习场景</h2>
        </div>
        <div className="phrase-scenes" role="group" aria-label="练习场景">
          {scenes.map(([key, label, Icon]) => (
            <button key={key} className="module-category-toggle" aria-pressed={scene === key}
              onClick={() => changeScene(key)}>
              <Icon size={16} /><span>{label}</span><small>{selectPhrases(key, results).length}</small>
            </button>
          ))}
        </div>
        <div className="overall">
          <div className="section-line">
            <h3>已掌握</h3><span>{mastered} / {phrases.length}</span>
          </div>
          <div className="bar"><i style={{ width: mastered / phrases.length * 100 + '%' }} /></div>
          <small role="status">{saveFailed ? '本地保存失败，请检查浏览器设置。' : '短语进度仅保存在本机'}</small>
        </div>
      </aside>
      <div className="main-column">
        <section className="panel arena" onClick={e => {
          if (!(e.target as Element).closest('button') && window.getSelection()?.isCollapsed) focus()
        }}>
          <div className="arena-top">
            <div className="lesson-name"><i />{recall ? '只输入缺失的短语' : '输入完整例句'}</div>
            <div className="segmented" role="group" aria-label="短语练习模式">
              {modes.map(([key, label, Icon]) => (
                <button key={key} className={mode === key ? 'on' : ''} aria-pressed={mode === key}
                  onClick={() => {
                    if (mode !== key) dispatch({ type: 'mode', mode: key })
                    focus()
                  }}>
                  <Icon size={14} />{label}
                </button>
              ))}
            </div>
          </div>
          {!item ? (
            <div className="exercise">
              <h2 className="meaning" role="status">暂无待复习的短语</h2>
              <p className="note">拼写出错或查看完整答案后，短语会自动加入这里。</p>
              <button ref={allButton} className="primary" onClick={() => changeScene('all')}>
                练习全部短语<ChevronRight size={16} />
              </button>
            </div>
          ) : (
            <>
              <div className="exercise">
                <div className="exercise-meta">
                  <span className="counter">
                    {scene === 'review' ? '待复习 ' + pool.length + ' 条' :
                      <>短语 {pool.indexOf(item) + 1} <em>/ {pool.length}</em></>}
                  </span>
                  <span className="scene">{categories[item.category]}</span>
                  <span className="phrase-status" data-status={result?.status}>
                    {!result ? '未练' : result.status === 'review' ? '待复习' : '已掌握'}
                  </span>
                  <span>累计错误 {result?.errors ?? 0} 次</span>
                </div>
                <h2 className="meaning">{recall ? item.meaning : item.exampleZh}</h2>
                <div className="typing">
                  <input ref={field} className="type-field" value={typed}
                    aria-label={recall ? '输入缺失的短语' : '输入完整英文句子'}
                    aria-describedby="phrase-target" autoCapitalize="off" autoCorrect="off"
                    autoComplete="off" spellCheck={false} onPaste={e => e.preventDefault()}
                    onSelect={e => e.currentTarget.setSelectionRange(typed.length, typed.length)}
                    onKeyDown={e => {
                      if (e.nativeEvent.isComposing || e.altKey || e.metaKey || e.ctrlKey) return
                      if (e.key === 'Tab' && !e.shiftKey && !done) toggleHint()
                      else if (e.key === 'F2' && recall && !done) toggleAnswer()
                      else if (e.key === 'Escape') reset()
                      else if (e.key === 'Backspace') dispatch({ type: 'backspace' })
                      else if (e.key === 'Enter') advance()
                      else return
                      e.preventDefault()
                    }}
                    onChange={e => {
                      const value = e.target.value
                      if (done) return
                      if (value.length < typed.length) return dispatch({ type: 'backspace' })
                      if (!value.startsWith(typed) || value.length !== typed.length + 1) return
                      const char = value[typed.length]
                      if (settings.typingSound && /^[a-z]$/i.test(char)) typingSound.play(() => settings.typingSound)
                      dispatch({ type: 'type', char, strict: settings.strict })
                    }}
                  />
                  <div className="target" id="phrase-target" lang="en">
                    {recall ? before : [...before].map((_, i) => letter(i))}
                    <mark>{[...current].map((_, i) => letter(recall ? i : start + i))}</mark>
                    {recall ? after : [...after].map((_, i) => letter(start + current.length + i))}
                  </div>
                </div>
                {(!recall || done) && <p className="phrase-definition">
                  {recall ? item.exampleZh : item.meaning}
                </p>}
                {(done || hint === 'tip') && <p className="note phrase-tip">
                  <Lightbulb size={16} />{item.tip}
                </p>}
                {!done && <div className="exercise-tools">
                  <button onClick={toggleHint} aria-pressed={hint !== 'none'}>
                    {hint === 'none' ? <Eye size={15} /> : <EyeOff size={15} />}
                    {hint !== 'none' ? '隐藏提示' : recall ? '显示首字母' : '显示记忆提示'}<kbd>Tab</kbd>
                  </button>
                  {recall && <button onClick={toggleAnswer} aria-pressed={hint === 'answer'}>
                    {hint === 'answer' ? '隐藏答案' : '查看完整答案'}<kbd>F2</kbd>
                  </button>}
                </div>}
              </div>
              <div className="arena-bottom">
                <span role="status">
                  {done ? <CircleCheck size={16} /> : <i className="live-dot" />}
                  {feedback()}
                </span>
                <div>
                  <button className="reset" onClick={reset}>
                    <RotateCcw size={15} />重置<kbd>Esc</kbd>
                  </button>
                  <button className="primary" disabled={!done} onClick={advance}>
                    {pool.length ? '下一题' : '结束复习'}<kbd>Enter</kbd><ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
        {item && <Keyboard target={!recall && !done ? target[typed.length] : undefined}
          open={settings.keyboard} toggle={() => {
            toggleKeyboard()
            focus()
          }} />}
      </div>
    </div>
  )
}
