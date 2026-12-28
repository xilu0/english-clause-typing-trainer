import type { Draft, Item, State } from './model.ts'

export type Level = 1 | 2 | 3 | 4
export const levels = ['跟打', '关键词回忆', '语块回忆', '整句回忆']
export interface MemoryProgress {
  level: Level
  streak: number
  stage: number
  lastPracticedAt: number
  nextReviewAt: number
  successfulRecalls: number
  failedRecalls: number
  hintsUsed: number
}
interface Recall {
  id: string
  at: number
  gap: number
  hint: boolean
  wrong: boolean
  audio: boolean
}
export interface Step {
  id: string
  level: Level
  transfer?: boolean
}
export interface Round {
  steps: Step[]
  index: number
  startMs: number
  completed: number
  correct: number
  retry: string[]
  finished: boolean
  review: boolean
  nextId: string
  started: boolean
  attention?: boolean
}
export interface Learning {
  memory: Record<string, MemoryProgress>
  history: Recall[]
  startMs: number
  breakMs: number
  round?: Round
  days: number[]
  started: number
  finished: number
  continued: number
  reports: number
  focused: number
}
export const newLearning = (ms = 0): Learning => ({
  memory: {}, history: [], startMs: ms, breakMs: ms,
  days: [], started: 0, finished: 0, continued: 0, reports: 0, focused: 0,
})

// Calendar dates keep a review due all day across daylight saving changes.
function midnight(time: number, days = 0) {
  const date = new Date(time)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days).getTime()
}

export function dueIds(memory: Learning['memory'], now = Date.now()) {
  return Object.keys(memory)
    .filter(id => memory[id].nextReviewAt <= now)
    .sort((a, b) => memory[a].nextReviewAt - memory[b].nextReviewAt)
}

export function currentLevel(state: State): Level {
  const { round } = state.learning
  return round?.steps[round.index].level ??
    (state.settings.mode === 'guided' ? 1 : state.settings.recallLevel)
}

export function independent(result: Recall) {
  return !result.hint && !result.wrong && !result.audio
}

export function trackAttempt(state: State, now: number, startSession: boolean): Learning {
  const learning = startSession
    ? { ...state.learning, breakMs: state.practice.totals.focusMs }
    : state.learning
  const round = learning.round
  const today = midnight(now)
  const days = learning.days.includes(today) ? learning.days : [...learning.days, today]
  if (round && !round.started && (state.settings.roundSize || round.review)) {
    return { ...learning, days, started: learning.started + 1, round: { ...round, started: true } }
  }
  return days === learning.days ? learning : { ...learning, days }
}

export function engagement(learning: Learning, now = Date.now()) {
  const active = (start: number) => learning.days.filter(day =>
    day >= midnight(now, start) && day < midnight(now, start + 7)).length
  const ratio = (count: number, total: number) =>
    total ? Math.round(count * 100 / total) + '%' : '—'
  return [
    ['近 7 天练习', active(-6) + ' 天'],
    ['前 7 天练习', active(-13) + ' 天'],
    ['整轮完成率', ratio(learning.finished, learning.started)],
    ['完成后继续率', ratio(learning.continued, learning.finished)],
    ['自评专注', learning.focused + ' / ' + learning.reports + ' 次'],
  ]
}

export function recordCompletion(state: State, draft: Draft, now: number): Learning {
  const learning = state.learning
  const { memory, round } = learning
  const { id } = draft
  const level = currentLevel(state)
  const previous = memory[id]
  const recall = level > 1
  const result: Recall = {
    id, at: now,
    gap: previous ? Math.round((midnight(now) - midnight(previous.lastPracticedAt)) / 86400000) : 0,
    hint: draft.revealed.length > 0,
    audio: !!draft.audio,
    wrong: !!draft.wrongRecall,
  }
  const success = recall && independent(result)
  let stage = previous?.stage ?? 0
  let streak = previous?.level === level ? previous.streak : 0
  let nextLevel: Level = previous?.level ?? 2
  if (recall) {
    // Early repetitions cannot advance the spacing schedule.
    if (!success) stage = 0
    else if (!previous || now >= previous.nextReviewAt || !stage) stage = Math.min(stage + 1, 4)
    streak = success ? Math.max(0, streak) + 1 : Math.min(0, streak) - 1
    nextLevel = Math.max(1, Math.min(4, level + Math.trunc(streak / 2))) as Level
    if (Math.abs(streak) === 2) streak = 0
  } else if (nextLevel === 1) {
    nextLevel = 2
  }
  const entry: MemoryProgress = {
    level: nextLevel, stage, streak,
    lastPracticedAt: now,
    nextReviewAt: success && previous?.nextReviewAt > now
      ? previous.nextReviewAt
      : midnight(now, recall ? [1, 1, 3, 7, 14][stage] : 1),
    successfulRecalls: (previous?.successfulRecalls ?? 0) + Number(success),
    failedRecalls: (previous?.failedRecalls ?? 0) + Number(recall && !success),
    hintsUsed: (previous?.hintsUsed ?? 0) + draft.revealed.length,
  }
  return {
    ...learning,
    finished: learning.finished + Number(!!round?.started && round.completed + 1 === round.steps.length),
    memory: { ...memory, [id]: entry },
    history: recall ? [...learning.history, result] : learning.history,
    ...(round && { round: {
      ...round,
      completed: round.completed + 1,
      correct: round.correct + Number(success),
      retry: recall && !success ? [...round.retry, id] : round.retry,
    } }),
  }
}

export function createRound(state: State, ids: string[], first: string, review?: string[], now = Date.now()): Round {
  const { memory } = state.learning
  const limit = state.settings.roundSize || 10
  const steps: Step[] = []
  const start = Math.max(0, ids.indexOf(first))
  const ordered = [...ids.slice(start), ...ids.slice(0, start)]
  const due = review ?? dueIds(memory, now).filter(id => ids.includes(id))
  for (const id of due.slice(0, limit)) {
    steps.push({ id, level: memory[id]?.level ?? 2 })
  }
  let nextId = first
  const available = ordered.filter(id => !due.includes(id))
  const pool = [...available.filter(id => !memory[id]), ...available.filter(id => memory[id])]
  const pending: Step[] = []
  let index = 0
  while (!review && pool.length && steps.length < limit) {
    const left = limit - steps.length
    if (pending.length && (left <= pending.length || pending.length >= Math.min(3, pool.length))) {
      steps.push(pending.shift()!)
      continue
    }
    const id = pool[index++ % pool.length]
    nextId = ids[(ids.indexOf(id) + 1) % ids.length]
    const level = memory[id]?.level ?? 1
    steps.push({ id, level })
    if (level === 1 && left > pending.length + 1) pending.push({ id, level: 2 })
  }
  return {
    steps, started: false, index: 0, startMs: state.practice.totals.focusMs, completed: 0,
    correct: 0, retry: [], finished: false, review: !!review, nextId,
  }
}

export function learningStats(state: State, signedIn = false) {
  const { history, startMs } = state.learning
  const rate = (events: Recall[], match = independent) =>
    events.length ? Math.round(events.filter(match).length * 100 / events.length) + '%' : '—'
  const minutes = (state.practice.totals.focusMs - startMs) / 60000
  const delayed = history.filter(e => e.gap > 0 && independent(e)).length
  return [
    ['次日独立回忆率', rate(history.filter(e => e.gap === 1))],
    ['7 天回忆率', rate(history.filter(e => e.gap === 7))],
    ['独立回忆率', rate(history)],
    ['提示使用率', rate(history, e => e.hint)],
    // Signed-in history spans devices, but the focus clock is local.
    ...(signedIn ? [] : [
      ['每分钟独立回忆', minutes ? (history.filter(independent).length / minutes).toFixed(2) : '—'],
      ['每分钟跨日回忆成功', minutes ? (delayed / minutes).toFixed(2) : '—'],
    ]),
  ]
}

const devSecOpsPairs = [
  ['paired-scenes-01', 'paired-scenes-02'],
  ['paired-scenes-03', 'paired-scenes-04'],
  ['paired-scenes-05', 'paired-scenes-06'],
  ['paired-scenes-07', 'paired-scenes-08'],
]

export function createTransferLookup(items: Item[]) {
  const targets = new Map<string, string>()
  function pair(a: string, b: string) {
    targets.set(a, b)
    targets.set(b, a)
  }
  for (const [tech, daily] of devSecOpsPairs) pair(tech, daily)
  // The curriculum lists each technical example immediately before its daily partner.
  for (const [index, item] of items.entries()) {
    if (!item.grammarLessonId || item.scene !== 'tech') continue
    const next = items[index + 1]
    if (next?.scene === 'daily' && next.grammarLessonId === item.grammarLessonId)
      pair(item.id, next.id)
  }
  return (id: string) => targets.get(id)
}
