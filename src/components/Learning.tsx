import { useEffect, useState } from 'react'
import { CalendarDays, ChevronRight, Coffee, Repeat2 } from 'lucide-react'
import { builtInItems } from '../data/curriculum'
import { createTransferLookup, engagement, learningStats } from '../learning'
import type { State } from '../model'

const transferTarget = createTransferLookup(builtInItems)

export function LearningStats({ state, due, review, transfer, signedIn }: {
  signedIn: boolean
  state: State
  due: string[]
  review: () => void
  transfer: (id: string) => void
}) {
  const target = Object.entries(state.learning.memory)
    .filter(([, m]) => m.successfulRecalls)
    .sort(([, a], [, b]) => b.lastPracticedAt - a.lastPracticedAt)
    .map(([id]) => transferTarget(id))
    .find(Boolean)
  return (
    <section className="panel stats learning-stats">
      <div className="section-line">
        <h2><CalendarDays size={18} />记忆与复习</h2>
        <button className="primary" disabled={!due.length} onClick={review}>
          待复习 {due.length} 句 <ChevronRight size={15} />
        </button>
      </div>
      <dl>
        {learningStats(state, signedIn).map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      <p>共 {state.learning.history.length} 次回忆。隐藏词首次输入正确，且未使用提示或重读，计为独立回忆。</p>
      <p>次日和 7 天按距上次完成该句的自然日计算。{signedIn ? '练习习惯与专注自评仅统计本机数据。' : '每分钟按累计专注时间计算。'}暂无数据时显示 —。</p>
      <details>
        <summary>练习习惯与专注自评</summary>
        <dl>
          {engagement(state.learning).map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
        <p>整轮按开始输入的限量轮次统计，跳过题目不算整轮完成。继续率统计完成后从小结进入下一轮的比例。</p>
      </details>
      {target && <button className="text-btn" onClick={() => transfer(target)}>
        <Repeat2 size={15} /> 迁移练习 · 用学过的句型换个场景
      </button>}
    </section>
  )
}

export function RoundSummary({ state, resume, finish, retry, transfer, report }: {
  state: State
  report: (attention: boolean) => void
  resume: () => void
  finish: () => void
  retry: () => void
  transfer: (id: string) => void
}) {
  const round = state.learning.round!
  const total = state.practice.totals.focusMs
  const seconds = Math.floor((total - round.startMs) / 1000)
  const interval = state.settings.breakMinutes
  const suggest = interval > 0 && total - state.learning.breakMs >= interval * 60000
  const [until, setUntil] = useState(0)
  const [remaining, setRemaining] = useState(0)
  useEffect(() => {
    if (!until) return
    const tick = () => setRemaining(Math.max(0, Math.ceil((until - Date.now()) / 1000)))
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [until])
  const target = round.steps.filter(step => !step.transfer &&
    state.learning.memory[step.id]?.successfulRecalls).map(step => transferTarget(step.id)).find(Boolean)
  const missed = round.steps.length - round.completed
  return (
    <section className="panel round-summary">
      <div className="eyebrow">本轮小结</div>
      <h2>完成 {round.completed} 句{missed > 0 && ' · 跳过 ' + missed + ' 句'}</h2>
      <p>专注 {Math.floor(seconds / 60)} 分 {seconds % 60} 秒 · 独立回忆 {round.correct} / {round.correct + round.retry.length} 次</p>
      {suggest && <p className="rest">
        <Coffee size={17} />
        {until ? (remaining ? '休息中 · 剩余 ' + remaining + ' 秒' : '休息结束') :
          <button onClick={() => setUntil(Date.now() + 120000)}>
            已专注 {Math.floor((total - state.learning.breakMs) / 60000)} 分钟，休息 2 分钟
          </button>}
      </p>}
      {!missed && state.learning.finished % 3 === 0 && (
        <div className="attention">
          {round.attention === undefined ? <>
            这轮能保持专注吗？（选填）
            <button onClick={() => report(true)}>能</button>
            <button onClick={() => report(false)}>有些走神</button>
          </> : '已记录本轮专注自评'}
        </div>
      )}
      <div className="round-actions">
        <button className="primary" autoFocus onClick={resume}>继续下一轮 <ChevronRight size={16} /></button>
        {!!round.retry.length && <button onClick={retry}>再练 {new Set(round.retry).size} 句</button>}
        {target && <button onClick={() => transfer(target)}>迁移练习</button>}
        <button onClick={finish}>结束练习</button>
      </div>
    </section>
  )
}
