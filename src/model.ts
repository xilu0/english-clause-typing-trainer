import { currentLevel, newLearning, recordCompletion, trackAttempt, type Learning, type Level } from './learning.ts'

export interface Item {
  id: string
  text: string
  meaning: string
  contextTag: string
  grammarLessonId?: string
  scene?: 'tech' | 'daily'
  chunks: { phrase: string; note: string }[]
  recallPhrase?: string
  recallBlanks: string[]
}
export interface Song {
  id: string
  title: string
  lyrics: string
}
export interface Count {
  attempts: number
  errors: number
}
export interface PracticeMetrics extends Count {
  focusMs: number
  chunks: number
}
interface TrackedProgress {
  latest: PracticeMetrics | null
  totals: PracticeMetrics
}
export interface Settings {
  mode: 'guided' | 'recall' | 'smart'
  roundSize: 0 | 5 | 10 | 20
  focusView: boolean
  breakMinutes: 0 | 10 | 20 | 30
  recallLevel: Exclude<Level, 1>
  strict: boolean
  chunks: boolean
  keyboard: boolean
  handGuide: boolean
  autoAdvance: boolean
  typingSound: boolean
  sentenceAudio: boolean
  cue: 'off' | 'word' | 'chunk'
  accent: 'en-US' | 'en-GB'
  rate: number
}
export interface Draft extends Count {
  id: string
  typed: string
  elapsed: number
  revealed: number[]
  attemptedTo: number
  reachedChunks: number
  done: boolean
  audio?: boolean
  wrongRecall?: boolean
}
export interface State {
  version: 1
  songs?: Song[]
  settings: Settings
  draft: Draft
  completed: Record<string, Count>
  words: Record<string, Count>
  keys: Record<string, Count>
  review: string[]
  learning: Learning
  practice: TrackedProgress
}
export const emptyPracticeMetrics = (): PracticeMetrics => ({
  focusMs: 0,
  chunks: 0,
  attempts: 0,
  errors: 0,
})
const emptyPractice = (): TrackedProgress => ({
  latest: null,
  totals: emptyPracticeMetrics(),
})
export const freshDraft = (id: string): Draft => ({
  id,
  typed: '',
  elapsed: 0,
  attempts: 0,
  errors: 0,
  revealed: [],
  attemptedTo: 0,
  reachedChunks: 0,
  done: false,
})
export const initial = (id: string): State => ({
  version: 1,
  draft: freshDraft(id),
  completed: {},
  words: {},
  keys: {},
  review: [],
  practice: emptyPractice(),
  learning: newLearning(),
  settings: {
    mode: 'guided',
    roundSize: 10,
    focusView: false,
    breakMinutes: 20,
    recallLevel: 2,
    strict: false,
    chunks: true,
    keyboard: true,
    handGuide: true,
    autoAdvance: false,
    typingSound: true,
    sentenceAudio: true,
    cue: 'off',
    accent: 'en-US',
    rate: 1,
  },
})
export const wordsOf = (text: string) => [
  ...text.matchAll(/[a-z]+(?:'[a-z]+)*/gi),
]
export function songItems(song: Song): Item[] {
  if (
    typeof song?.id !== 'string' ||
    !/^song-[a-z0-9-]+$/.test(song.id) ||
    typeof song.title !== 'string' ||
    !song.title.trim() ||
    typeof song.lyrics !== 'string'
  ) throw Error('请填写歌名和歌词。')
  const items: Item[] = []
  for (const [index, line] of song.lyrics.split(/\r?\n/).entries()) {
    if (!line.trim()) continue
    const [english, ...translation] = line.split('|')
    const text = english.trim()
      .replace(/\s+/g, ' ')
      .replace(/[‘’]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/[–—]/g, '-')
      .replace(/…/g, '...')
    const words = wordsOf(text).map(([word]) => word.toLowerCase())
    if (!words.length || !/^[ -~]+$/.test(text))
      throw Error('第 ' + (index + 1) + ' 行需要英文歌词。中文提示请放在 | 后面。')
    const number = items.length + 1
    items.push({
      id: song.id + '-' + number,
      text,
      meaning: translation.join('|').trim() || '第 ' + number + ' 行',
      contextTag: '我的歌词',
      chunks: text.split(/(?<=[,;.!?]) /).map((phrase) => ({ phrase, note: '' })),
      recallBlanks: [words.reduce((longest, word) => longest.length > word.length ? longest : word)],
    })
  }
  if (!items.length) throw Error('请粘贴英文歌词，每行一句。')
  return items
}
export const accuracy = (c: Count) =>
  c.attempts ? Math.round(100 * (1 - c.errors / c.attempts)) : 100
const minuteMs = 60_000
export const focusMinutes = (focusMs: number) => Math.floor(focusMs / minuteMs)
export function practiceAccuracy({ attempts, errors }: Count) {
  if (attempts === 0) return null
  // Round with integer arithmetic so exact half percentages round up.
  const total = BigInt(attempts)
  const correct = BigInt(attempts - errors)
  return Number((200n * correct + total) / (2n * total))
}
function addPractice(
  progress: TrackedProgress,
  delta: Partial<PracticeMetrics>,
  startSession = false,
): TrackedProgress {
  const add = (metrics: PracticeMetrics): PracticeMetrics => ({
    focusMs: metrics.focusMs + (delta.focusMs ?? 0),
    chunks: metrics.chunks + (delta.chunks ?? 0),
    attempts: metrics.attempts + (delta.attempts ?? 0),
    errors: metrics.errors + (delta.errors ?? 0),
  })
  return {
    latest: add((startSession ? null : progress.latest) ?? emptyPracticeMetrics()),
    totals: add(progress.totals),
  }
}
function chunksReached(item: Item, length: number) {
  let end = 0
  let reached = 0
  for (const { phrase } of item.chunks) {
    end += phrase.length
    if (end > length) break
    reached++
    end++ // The space between chunks.
  }
  return reached
}
const focusIdleMs = 60_000
export interface FocusClock {
  savedThrough: number
  lastInput: number
}
export function focusCheckpointAt(clock: FocusClock, focusMs: number) {
  return Math.min(
    clock.lastInput + focusIdleMs,
    clock.savedThrough + minuteMs - (focusMs % minuteMs),
  )
}
export function checkpointFocus(
  state: State,
  clock: FocusClock | null,
  now: number,
  stop = false,
) {
  if (clock === null) return { state, clock }
  const idleAt = clock.lastInput + focusIdleMs
  const savedThrough = Math.min(now, idleAt)
  const focusMs = Math.max(0, savedThrough - clock.savedThrough)
  return {
    state: focusMs
      ? { ...state, practice: addPractice(state.practice, { focusMs }) }
      : state,
    clock: stop || now >= idleAt ? null : { ...clock, savedThrough },
  }
}
export function speed(d: Draft, target: string) {
  const correct = [...d.typed].filter((c, i) => c === target[i]).length
  return d.elapsed ? Math.round((correct * 12000) / d.elapsed) : 0
}
function add(
  map: Record<string, Count>,
  key: string,
  attempts: number,
  errors: number,
) {
  const prev = Object.hasOwn(map, key) ? map[key] : { attempts: 0, errors: 0 }
  return {
    ...map,
    [key]: { attempts: prev.attempts + attempts, errors: prev.errors + errors },
  }
}
export function input(
  state: State,
  item: Item,
  char: string,
  startSession = false,
  now = Date.now(),
): State {
  const old = state.draft
  if (old.done || char.length !== 1) return state
  const pos = old.typed.length
  const expected = item.text[pos]
  const error = Number(expected !== char)
  const typed = error && state.settings.strict ? old.typed : old.typed + char
  const reachedChunks = Math.max(old.reachedChunks, chunksReached(item, typed.length))
  const level = currentLevel(state)
  const wrongRecall = error && level > 1 && blanks(item, level).some(
    m => pos >= m.index && pos < m.index + m[0].length,
  )
  const draft = {
    ...old,
    ...(wrongRecall && { wrongRecall: true }),
    typed,
    attempts: old.attempts + 1,
    errors: old.errors + error,
    attemptedTo: Math.max(old.attemptedTo, pos + 1),
    reachedChunks,
    done: typed.length === item.text.length,
  }
  const learning = trackAttempt(state, now, startSession)
  const word = wordsOf(item.text).find(
    (m) => pos >= m.index && pos < m.index + m[0].length,
  )
  return {
    ...state,
    draft,
    learning: draft.done ? recordCompletion({ ...state, learning }, draft, now) : learning,
    practice: addPractice(
      state.practice,
      { attempts: 1, errors: error, chunks: reachedChunks - old.reachedChunks },
      startSession,
    ),
    keys: add(state.keys, expected, 1, error),
    words: word
      ? add(state.words, word[0].toLowerCase(), 1, error)
      : state.words,
    completed: draft.done
      ? add(state.completed, item.id, draft.attempts, draft.errors)
      : state.completed,
  }
}
export function weakest(map: Record<string, Count>) {
  return Object.entries(map)
    .filter(([, c]) => c.errors)
    .sort(
      (a, b) =>
        b[1].errors / b[1].attempts - a[1].errors / a[1].attempts ||
        b[1].errors - a[1].errors ||
        a[0].localeCompare(b[0]),
    )
}
export function reviewQueue(s: State, items: Item[]) {
  const words = weakest(s.words)
    .slice(0, 5)
    .map(([w]) => w)
  const keys = weakest(s.keys)
    .slice(0, 5)
    .map(([k]) => k)
  return items
    .map((item) => ({
      id: item.id,
      score:
        wordsOf(item.text).filter((m) => words.includes(m[0].toLowerCase()))
          .length *
          2 +
        keys.filter((k) => item.text.includes(k)).length,
    }))
    .filter((i) => i.score)
    .sort((a, b) => b.score - a.score)
    .map((i) => i.id)
}
export function blanks(item: Item, level: Level = 2) {
  const words = wordsOf(item.text)
  if (level === 1) return []
  if (level === 4) return words
  const phrase = item.recallPhrase
  const startIndex = phrase ? item.text.indexOf(phrase) : 0
  const targets = phrase
    ? words.filter(m => m.index >= startIndex && m.index < startIndex + phrase.length)
    : words.filter(m => item.recallBlanks.some(w => w.toLowerCase() === m[0].toLowerCase()))
  if (level === 2 || !targets.length) return targets
  // Expand a target into a whole chunk. For one-word chunks, use
  // another phrase so L3 always asks for more words when possible.
  let start = 0
  const chunks = item.chunks.map(({ phrase }) => {
    const end = start + phrase.length
    const chunk = words.filter(m => m.index >= start && m.index < end)
    start = end + 1
    return chunk
  })
  const expands = (chunk: typeof words) => chunk.some(m => !targets.includes(m))
  const extra = chunks.find(chunk => chunk.some(m => targets.includes(m)) && expands(chunk))
    ?? chunks.find(expands)
  return words.filter(m => targets.includes(m) || extra?.includes(m))
}
const nat = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v)
const count = (v: unknown) =>
  object(v) && nat(v.attempts) && nat(v.errors) && v.errors <= v.attempts
const practiceMetrics = (v: unknown): v is PracticeMetrics =>
  object(v) && count(v) && nat(v.focusMs) && nat(v.chunks)
function validPractice(v: unknown) {
  if (!object(v) || !practiceMetrics(v.totals)) return false
  const { latest, totals } = v
  if (latest === null) {
    return totals.focusMs === 0 && totals.chunks === 0 && totals.attempts === 0
  }
  return (
    practiceMetrics(latest) &&
    latest.focusMs <= totals.focusMs &&
    latest.chunks <= totals.chunks &&
    count({
      attempts: totals.attempts - latest.attempts,
      errors: totals.errors - latest.errors,
    })
  )
}
// Only skip known retired exercises. Other unknown IDs still fail validation.
const retiredIds = new Set([
  'take-me-to-your-heart-chorus-01',
  'take-me-to-your-heart-chorus-02',
])

function removeRetiredExercises(s: State, fallback: string) {
  for (const id of retiredIds) {
    delete s.completed?.[id]
    delete s.learning?.memory?.[id]
  }
  if (Array.isArray(s.learning?.history))
    s.learning.history = s.learning.history.filter(entry => !retiredIds.has(entry?.id))
  if (Array.isArray(s.review))
    s.review = s.review.filter(id => !retiredIds.has(id))

  const round = s.learning?.round
  if (round && s.settings?.mode === 'smart' && s.draft && (
    retiredIds.has(round.nextId) ||
    (Array.isArray(round.steps) && round.steps.some(step => retiredIds.has(step?.id))) ||
    (Array.isArray(round.retry) && round.retry.some(id => retiredIds.has(id)))
  )) {
    delete s.learning.round
    s.settings.mode = 'guided'
    s.draft.revealed = []
  }
  if (retiredIds.has(s.draft?.id) && Array.isArray(s.review))
    s.draft = freshDraft(s.review[0] ?? fallback)
}

const invalidBackup = '备份格式无效，或题库版本不匹配。'
export function parseBackup(raw: string, items: Item[]): State {
  const s = JSON.parse(raw)
  if (s?.songs !== undefined) {
    if (!Array.isArray(s.songs)) throw Error(invalidBackup)
    const songs: Song[] = s.songs
    const lyrics = songs.flatMap(songItems)
    if (new Set(songs.map((song) => song.id)).size !== songs.length)
      throw Error(invalidBackup)
    items = [...items, ...lyrics]
  }
  if (s && items.length) removeRetiredExercises(s, items[0].id)
  const ids = new Set(items.map((i) => i.id))
  const d = s?.draft,
    p = s?.settings
  const item = items.find((i) => i.id === d?.id)
  const mapsValid = ['completed', 'words', 'keys'].every(
    (k) =>
      object(s?.[k]) &&
      Object.entries(s[k]).every(
        ([key, c]) =>
          count(c) &&
          (k === 'completed'
            ? ids.has(key)
            : k === 'keys'
              ? /^[ -~]$/.test(key)
              : /^[a-z]+(?:'[a-z]+)*$/.test(key)),
      ),
  )
  if (
    s?.version !== 1 ||
    !item ||
    !object(p) ||
    !mapsValid ||
    typeof p.mode !== 'string' ||
    !['guided', 'recall', 'smart'].includes(p.mode) ||
    typeof p.cue !== 'string' ||
    !['off', 'word', 'chunk'].includes(p.cue) ||
    typeof p.accent !== 'string' ||
    !['en-US', 'en-GB'].includes(p.accent) ||
    typeof p.rate !== 'number' ||
    ![0.85, 1, 1.15].includes(p.rate) ||
    !['strict', 'chunks', 'keyboard', 'sentenceAudio'].every(
      (k) => typeof p[k] === 'boolean',
    ) ||
    ('handGuide' in p && typeof p.handGuide !== 'boolean') ||
    ('autoAdvance' in p && typeof p.autoAdvance !== 'boolean') ||
    ('typingSound' in p && typeof p.typingSound !== 'boolean') ||
    !count(d) ||
    typeof d.typed !== 'string' ||
    !/^[ -~]*$/.test(d.typed) ||
    d.typed.length > item.text.length ||
    d.attempts < d.typed.length ||
    !nat(d.elapsed) ||
    !nat(d.attemptedTo) ||
    d.attemptedTo < d.typed.length ||
    d.attemptedTo > item.text.length ||
    d.done !== (d.typed.length === item.text.length) ||
    (d.done && !Object.hasOwn(s.completed, item.id)) ||
    !Array.isArray(d.revealed) ||
    ['audio', 'wrongRecall'].some(k => k in d && typeof d[k] !== 'boolean') ||
    !Array.isArray(s.review) ||
    !s.review.every((id: string) => ids.has(id)) ||
    new Set(s.review).size !== s.review.length ||
    (s.review.length && !s.review.includes(item.id))
  )
    throw Error(invalidBackup)
  const reached = chunksReached(item, d.typed.length)
  if (!Object.hasOwn(s, 'practice') && !Object.hasOwn(d, 'reachedChunks')) {
    s.practice = emptyPractice()
    d.reachedChunks = reached
  } else if (
    !validPractice(s.practice) ||
    !nat(d.reachedChunks) ||
    d.reachedChunks < reached ||
    d.reachedChunks > chunksReached(item, d.attemptedTo)
  ) {
    throw Error(invalidBackup)
  }
  if (!Object.hasOwn(s, 'learning')) {
    s.learning = newLearning(s.practice.totals.focusMs)
    if (p.mode === 'recall' && d.errors) d.wrongRecall = true
  }
  s.settings = { ...initial(item.id).settings, ...p }
  if (!validLearning(s, ids) || !d.revealed.every((pos: unknown) =>
    blanks(item, currentLevel(s)).some(m => m.index === pos),
  )) throw Error(invalidBackup)
  return s as State
}

function validLearning(s: State, ids: Set<string>) {
  const { settings, learning } = s
  const total = s.practice.totals.focusMs
  if (!learning || !object(learning.memory) || !Array.isArray(learning.history) ||
    !nat(learning.startMs) || learning.startMs > total ||
    !nat(learning.breakMs) || learning.breakMs > total ||
    ![0, 5, 10, 20].includes(settings.roundSize) ||
    ![0, 10, 20, 30].includes(settings.breakMinutes) ||
    ![2, 3, 4].includes(settings.recallLevel) ||
    typeof settings.focusView !== 'boolean') return false
  const level = (n: number) => [1, 2, 3, 4].includes(n)
  const date = (n: number) => nat(n) && n < 8640000000000000
  if (!Array.isArray(learning.days) || !learning.days.every(date) ||
    ![learning.started, learning.finished, learning.continued, learning.reports, learning.focused].every(nat) ||
    learning.started < learning.finished || learning.finished < learning.continued ||
    learning.finished < learning.reports || learning.reports < learning.focused) return false
  if (!Object.entries(learning.memory).every(([id, m]) =>
    ids.has(id) && m && level(m.level) && [-1, 0, 1].includes(m.streak) &&
    nat(m.stage) && m.stage <= 4 && date(m.lastPracticedAt) && date(m.nextReviewAt) &&
    nat(m.successfulRecalls) && nat(m.failedRecalls) && nat(m.hintsUsed),
  ) || !learning.history.every(e => e && ids.has(e.id) && date(e.at) &&
    Number.isSafeInteger(e.gap) && [e.hint, e.audio, e.wrong].every(v => typeof v === 'boolean'),
  )) return false
  const r = learning.round
  if (r === undefined) return settings.mode !== 'smart'
  return settings.mode === 'smart' && !s.review.length && !!r &&
    Array.isArray(r.steps) && r.steps.length > 0 && r.steps.length <= 20 &&
    r.steps.every(step => step && ids.has(step.id) && level(step.level) &&
      (step.transfer === undefined || typeof step.transfer === 'boolean')) &&
    nat(r.index) && r.steps[r.index]?.id === s.draft.id &&
    nat(r.startMs) && r.startMs <= total && ids.has(r.nextId) &&
    typeof r.started === 'boolean' && (r.attention === undefined || typeof r.attention === 'boolean') &&
    typeof r.review === 'boolean' && typeof r.finished === 'boolean' &&
    (!r.finished || r.index === r.steps.length - 1) &&
    nat(r.completed) && r.completed <= r.index + Number(s.draft.done) &&
    nat(r.correct) && Array.isArray(r.retry) && r.retry.every(id => ids.has(id)) &&
    r.correct + r.retry.length <= r.completed
}
