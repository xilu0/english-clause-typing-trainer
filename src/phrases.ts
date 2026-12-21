import phrases from './data/phrases.json' with { type: 'json' }

export type Phrase = typeof phrases[number]
export type Scene = 'all' | 'work' | 'daily' | 'review'
type Mode = 'guided' | 'recall'
type Hint = 'none' | 'initials' | 'answer' | 'tip'
type Result = { status: 'review' | 'mastered', errors: number }
type Results = Record<string, Result>

export interface PhraseState {
  scene: Scene
  mode: Mode
  current: string
  results: Results
  typed: string
  hint: Hint
  needsReview: boolean
  rejected: boolean
}

export type PhraseAction =
  | { type: 'scene', scene: Scene }
  | { type: 'mode', mode: Mode }
  | { type: 'hint', hint: Hint }
  | { type: 'type', char: string, strict: boolean }
  | { type: 'backspace' | 'reset' | 'next' }

export function selectPhrases(scene: Scene, results: Results) {
  if (scene === 'all') return phrases
  if (scene === 'review') return phrases.filter(p => results[p.phrase]?.status === 'review')
  return phrases.filter(p => scene === 'daily' ? p.category === 'daily' : p.category !== 'daily')
}

function restart(state: PhraseState): PhraseState {
  return {
    ...state, typed: '', needsReview: false, rejected: false,
    hint: state.mode === 'guided' ? 'tip' : 'none',
  }
}

export function phraseTarget(item: Phrase, mode: Mode) {
  return mode === 'guided' ? item.example : item.phrase
}

export function phraseDisplay(state: PhraseState, target: string) {
  if (state.mode === 'guided' || state.hint === 'answer') return target
  return [...target].map((char, index) => {
    const initial = index === 0 || target[index - 1] === ' '
    if (state.hint === 'initials' && initial) return char
    return state.typed[index] ?? (char === ' ' ? ' ' : '_')
  }).join('')
}

export function restorePhrases(raw: string | null): PhraseState {
  let saved: Partial<PhraseState> = {}
  try {
    if (raw) saved = JSON.parse(raw) ?? {}
  } catch {
    // Ignore a broken local save.
  }
  const results: Results = {}
  for (const { phrase } of phrases) {
    const result = saved.results?.[phrase]
    if (result && (result.status === 'review' || result.status === 'mastered') &&
        Number.isSafeInteger(result.errors) && result.errors >= 0) {
      results[phrase] = { status: result.status, errors: result.errors }
    }
  }
  const scene = saved.scene === 'daily' || saved.scene === 'work' || saved.scene === 'review'
    ? saved.scene : 'all'
  const mode = saved.mode === 'recall' ? 'recall' : 'guided'
  const pool = selectPhrases(scene, results)
  const item = phrases.find(p => p.phrase === saved.current)
  const state: PhraseState = {
    scene, mode, results, current: pool[0]?.phrase ?? '', typed: '',
    hint: mode === 'guided' ? 'tip' : 'none', needsReview: false, rejected: false,
  }
  if (!item) return state
  // Keep the last clean review on screen until Enter, including during a retry.
  const reviewed = scene === 'review' && results[item.phrase]?.status === 'mastered'
  if (!pool.includes(item) && !reviewed) return state
  const target = phraseTarget(item, mode)
  state.current = item.phrase
  if (typeof saved.typed !== 'string' || saved.typed.length > target.length ||
      !/^[ -~]*$/.test(saved.typed)) return state
  state.typed = saved.typed
  state.rejected = saved.rejected === true
  if (mode === 'guided') state.hint = saved.hint === 'none' ? 'none' : 'tip'
  else if (saved.hint === 'initials' || saved.hint === 'answer') state.hint = saved.hint
  state.needsReview = saved.needsReview === true || state.hint === 'answer' || !target.startsWith(state.typed)
  return state
}

function record(state: PhraseState, error = false): PhraseState {
  const errors = (state.results[state.current]?.errors ?? 0) + Number(error)
  const status = state.needsReview ? 'review' : 'mastered'
  return { ...state, results: { ...state.results, [state.current]: { status, errors } } }
}

export function phraseReducer(state: PhraseState, action: PhraseAction): PhraseState {
  if (action.type === 'scene') {
    const pool = selectPhrases(action.scene, state.results)
    const current = pool.find(p => p.phrase === state.current) ?? pool[0]
    return restart({ ...state, scene: action.scene, current: current?.phrase ?? '' })
  }
  if (action.type === 'mode') return restart({ ...state, mode: action.mode })
  if (action.type === 'reset') return restart(state)

  const item = phrases.find(p => p.phrase === state.current)
  if (!item) return state
  const target = phraseTarget(item, state.mode)
  if (state.typed === target) {
    if (action.type !== 'next') return state
    const pool = selectPhrases(state.scene, state.results)
    const index = phrases.indexOf(item)
    const next = pool.find(p => phrases.indexOf(p) > index) ?? pool[0]
    return restart({ ...state, current: next?.phrase ?? '' })
  }
  if (action.type === 'hint') {
    const hint = action.hint === state.hint ? 'none' : action.hint
    if (hint === 'answer') return record({ ...state, hint, needsReview: true })
    return { ...state, hint }
  }
  if (action.type === 'backspace') {
    return { ...state, rejected: false, typed: state.rejected ? state.typed : state.typed.slice(0, -1) }
  }
  if (action.type !== 'type' || !/^[ -~]$/.test(action.char) || state.typed.length >= target.length)
    return state
  const error = target[state.typed.length] !== action.char
  const rejected = error && action.strict
  const typed = rejected ? state.typed : state.typed + action.char
  const next = { ...state, typed, rejected, needsReview: state.needsReview || error }
  return error || typed === target ? record(next, error) : next
}
