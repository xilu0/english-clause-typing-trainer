export interface Item {
  id: string
  text: string
  meaning: string
  contextTag: string
  chunks: { phrase: string; note: string }[]
  recallBlanks: string[]
}
export interface Count {
  attempts: number
  errors: number
}
export interface Settings {
  mode: 'guided' | 'recall'
  strict: boolean
  chunks: boolean
  keyboard: boolean
  autoAdvance: boolean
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
  done: boolean
}
export interface State {
  version: 1
  settings: Settings
  draft: Draft
  completed: Record<string, Count>
  words: Record<string, Count>
  keys: Record<string, Count>
  review: string[]
}
export const freshDraft = (id: string): Draft => ({
  id,
  typed: '',
  elapsed: 0,
  attempts: 0,
  errors: 0,
  revealed: [],
  attemptedTo: 0,
  done: false,
})
export const initial = (id: string): State => ({
  version: 1,
  draft: freshDraft(id),
  completed: {},
  words: {},
  keys: {},
  review: [],
  settings: {
    mode: 'guided',
    strict: false,
    chunks: true,
    keyboard: true,
    autoAdvance: false,
    sentenceAudio: true,
    cue: 'off',
    accent: 'en-US',
    rate: 1,
  },
})
export const wordsOf = (text: string) => [
  ...text.matchAll(/[a-z]+(?:'[a-z]+)*/gi),
]
export const accuracy = (c: Count) =>
  c.attempts ? Math.round(100 * (1 - c.errors / c.attempts)) : 100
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
export function input(state: State, item: Item, char: string): State {
  const old = state.draft
  if (old.done || char.length !== 1) return state
  const pos = old.typed.length
  const expected = item.text[pos]
  const error = Number(expected !== char)
  const typed = error && state.settings.strict ? old.typed : old.typed + char
  const draft = {
    ...old,
    typed,
    attempts: old.attempts + 1,
    errors: old.errors + error,
    attemptedTo: Math.max(old.attemptedTo, pos + 1),
    done: typed.length === item.text.length,
  }
  const word = wordsOf(item.text).find(
    (m) => pos >= m.index && pos < m.index + m[0].length,
  )
  return {
    ...state,
    draft,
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
export function parseBackup(raw: string, items: Item[]): State {
  const s = JSON.parse(raw)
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
    throw Error('备份格式无效，或题库版本不匹配。')
  s.settings.autoAdvance ??= false
  return s as State
}
