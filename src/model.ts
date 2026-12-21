export interface Item {
  id: string
  text: string
  meaning: string
  contextTag: string
  chunks: { phrase: string; note: string }[]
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
  mode: 'guided' | 'recall'
  strict: boolean
  chunks: boolean
  keyboard: boolean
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
  settings: {
    mode: 'guided',
    strict: false,
    chunks: true,
    keyboard: true,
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
): State {
  const old = state.draft
  if (old.done || char.length !== 1) return state
  const pos = old.typed.length
  const expected = item.text[pos]
  const error = Number(expected !== char)
  const typed = error && state.settings.strict ? old.typed : old.typed + char
  const reachedChunks = Math.max(old.reachedChunks, chunksReached(item, typed.length))
  const draft = {
    ...old,
    typed,
    attempts: old.attempts + 1,
    errors: old.errors + error,
    attemptedTo: Math.max(old.attemptedTo, pos + 1),
    reachedChunks,
    done: typed.length === item.text.length,
  }
  const word = wordsOf(item.text).find(
    (m) => pos >= m.index && pos < m.index + m[0].length,
  )
  return {
    ...state,
    draft,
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
export function blanks(item: Item) {
  return wordsOf(item.text).filter((m) =>
    item.recallBlanks.some((w) => w.toLowerCase() === m[0].toLowerCase()),
  )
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
    !['guided', 'recall'].includes(p.mode) ||
    typeof p.cue !== 'string' ||
    !['off', 'word', 'chunk'].includes(p.cue) ||
    typeof p.accent !== 'string' ||
    !['en-US', 'en-GB'].includes(p.accent) ||
    typeof p.rate !== 'number' ||
    ![0.85, 1, 1.15].includes(p.rate) ||
    !['strict', 'chunks', 'keyboard', 'sentenceAudio'].every(
      (k) => typeof p[k] === 'boolean',
    ) ||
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
    !d.revealed.every((pos: unknown) =>
      blanks(item).some((m) => m.index === pos),
    ) ||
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
  s.settings.autoAdvance ??= false
  s.settings.typingSound ??= true
  return s as State
}
