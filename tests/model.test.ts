import assert from 'node:assert/strict'
import test from 'node:test'
import {
  initial,
  input,
  accuracy,
  speed,
  parseBackup,
  reviewQueue,
  freshDraft,
  blanks,
  focusCheckpointAt,
  focusMinutes,
  practiceAccuracy,
  checkpointFocus,
  type Item,
} from '../src/model.ts'
const item: Item = {
  id: 'sample',
  text: 'Go now.',
  meaning: '现在去。',
  contextTag: 'Daily Life',
  chunks: [{ phrase: 'Go', note: '' }, { phrase: 'now.', note: '' }],
  recallBlanks: ['go'],
}
test('flow keeps errors, backspace keeps attempts, completion is counted once', () => {
  let s = input(initial(item.id), item, 'X')
  assert.equal(s.draft.typed, 'X')
  s = { ...s, draft: { ...s.draft, typed: '' } }
  for (const c of item.text) s = input(s, item, c)
  assert.equal(s.draft.done, true)
  assert.equal(accuracy(s.draft), 88)
  assert.equal(speed({ ...s.draft, elapsed: 12000 }, item.text), 7)
  assert.deepEqual(s.completed[item.id], { attempts: 8, errors: 1 })
  assert.deepEqual(s.words.go, { attempts: 3, errors: 1 })
  assert.equal(input(s, item, 'x'), s)
  assert.deepEqual(parseBackup(JSON.stringify(s), [item]), s)
})
test('strict mode records the target key and word without advancing', () => {
  let s = initial(item.id)
  s.settings.strict = true
  s = input(s, item, 'x')
  assert.equal(s.draft.typed, '')
  assert.deepEqual(s.keys.G, { errors: 1, attempts: 1 })
  assert.deepEqual(
    reviewQueue(s, [item, { ...item, id: 'other', text: 'Ask.' }]),
    [item.id],
  )
  for (const c of item.text) s = input(s, item, c)
  assert.equal(s.draft.done, true)
})
test('backup rejects invalid types, missing lesson IDs and incomplete results', () => {
  const s = initial(item.id)
  for (const value of [
    null,
    {},
    { ...s, draft: freshDraft('missing') },
    { ...s, draft: { ...s.draft, done: true } },
    { ...s, settings: { ...s.settings, strict: 'true' } },
    { ...s, settings: { ...s.settings, autoAdvance: null } },
    { ...s, settings: { ...s.settings, typingSound: 'false' } },
    { ...s, settings: { ...s.settings, handGuide: 1 } },
    { ...s, words: { go: { errors: 2, attempts: 1 } } },
  ]) {
    assert.throws(() => parseBackup(JSON.stringify(value), [item]))
  }
})
test('recall matches complete words, case independently, including repeats', () => {
  assert.deepEqual(
    blanks({ ...item, text: 'Go, go again. Going?' }).map((m) => m.index),
    [0, 4],
  )
})

test('backups preserve auto-advance and default older saves to manual practice', () => {
  const state = input(initial(item.id), item, 'G')
  const { autoAdvance, ...legacySettings } = state.settings
  assert.equal(autoAdvance, false)
  const legacy = { ...state, settings: legacySettings }
  assert.deepEqual(parseBackup(JSON.stringify(legacy), [item]), state)
  state.settings.autoAdvance = true
  assert.deepEqual(parseBackup(JSON.stringify(state), [item]), state)
})

test('older backups show the hand guide and new backups preserve an explicit off', () => {
  const state = initial(item.id)
  const { handGuide, ...settings } = state.settings
  assert.equal(handGuide, true)
  assert.deepEqual(parseBackup(JSON.stringify({ ...state, settings }), [item]), state)
  state.settings.handGuide = false
  assert.deepEqual(parseBackup(JSON.stringify(state), [item]), state)
})

test('typing sound defaults to on and backups preserve an explicit off', () => {
  const state = input(initial(item.id), item, 'G')
  const { typingSound, ...legacySettings } = state.settings
  assert.equal(typingSound, true)
  const legacy = { ...state, settings: legacySettings }
  assert.deepEqual(parseBackup(JSON.stringify(legacy), [item]), state)
  state.settings.typingSound = false
  assert.deepEqual(parseBackup(JSON.stringify(state), [item]), state)
})

test('focus reaches a whole minute, caps delayed callbacks, and stops once', () => {
  const state = input(initial(item.id), item, 'G')
  const clock = { savedThrough: 1000, lastInput: 1000 }
  const before = checkpointFocus(state, clock, 60_000)
  assert.equal(focusMinutes(before.state.practice.totals.focusMs), 0)
  assert.equal(focusCheckpointAt(before.clock!, before.state.practice.totals.focusMs), 61_000)
  const onTime = checkpointFocus(before.state, before.clock, 61_000)
  assert.equal(focusMinutes(onTime.state.practice.totals.focusMs), 1)

  const minute = checkpointFocus(before.state, before.clock, 90_000)
  assert.equal(minute.state.practice.totals.focusMs, 60_000)
  assert.equal(focusMinutes(minute.state.practice.latest!.focusMs), 1)
  assert.equal(minute.clock, null)
  assert.equal(minute.state.draft, state.draft)

  const paused = checkpointFocus(state, clock, 42_000, true)
  assert.equal(paused.state.practice.totals.focusMs, 41_000)
  assert.equal(paused.clock, null)
  const again = checkpointFocus(paused.state, paused.clock, 58_000, true)
  assert.equal(again.state, paused.state)
})

test('strict and flow errors count toward accuracy but only typed progress earns credit', () => {
  for (const strict of [true, false]) {
    let state = initial(item.id)
    state.settings = { ...state.settings, strict, chunks: false }
    state = input(input(state, item, 'G'), item, 'x')
    assert.equal(state.practice.latest?.chunks, strict ? 0 : 1)
    assert.equal(practiceAccuracy(state.practice.totals), 50)
    assert.equal(state.draft.done, false)
    if (strict) state = input(state, item, 'o')
    assert.equal(state.practice.latest?.chunks, 1)
    assert.equal(state.practice.totals.errors, 1)
  }
})

test('backspace keeps chunk credit and a new draft can earn it again', () => {
  let state = input(input(initial(item.id), item, 'G'), item, 'o')
  state = { ...state, draft: { ...state.draft, typed: 'G' } }
  state = input(state, item, 'o')
  state = input(state, item, ' ')
  assert.equal(state.practice.latest?.chunks, 1)
  state = { ...state, draft: freshDraft(item.id) }
  state = input(input(state, item, 'G'), item, 'o')
  assert.equal(state.practice.latest?.chunks, 2)
  assert.equal(state.practice.totals.attempts, 6)
})

test('two sessions combine raw focus time and accuracy and survive a backup round trip', () => {
  const first = {
    ...item,
    text: 'Go now. Then wait.',
    chunks: [...item.chunks, { phrase: 'Then wait.', note: '' }],
  }
  const phrases = ['A'.repeat(16), 'B'.repeat(16), 'C'.repeat(16)]
  const second = {
    ...item,
    id: 'second',
    text: phrases.join(' '),
    chunks: phrases.map((phrase) => ({ phrase, note: '' })),
  }
  let state = input(initial(first.id), first, 'x')
  for (const char of first.text.slice(1, 10)) state = input(state, first, char)
  state = checkpointFocus(state, { savedThrough: 0, lastInput: 0 }, 40_000, true).state
  assert.deepEqual(state.practice.latest, { focusMs: 40_000, chunks: 2, attempts: 10, errors: 1 })
  assert.equal(state.draft.done, false)

  state = parseBackup(JSON.stringify(state), [first, second])
  state = { ...state, draft: freshDraft(second.id) }
  state = input(state, second, second.text[0], true)
  for (const char of second.text.slice(1)) state = input(state, second, char)
  state = checkpointFocus(state, { savedThrough: 0, lastInput: 0 }, 30_000, true).state
  const restored = parseBackup(JSON.stringify(state), [first, second])
  assert.deepEqual(restored, state)
  assert.deepEqual(restored.practice.latest, { focusMs: 30_000, chunks: 3, attempts: 50, errors: 0 })
  const totals = restored.practice.totals
  assert.deepEqual(totals, { focusMs: 70_000, chunks: 5, attempts: 60, errors: 1 })
  assert.equal(focusMinutes(totals.focusMs), 1)
  assert.equal(practiceAccuracy(totals), 98)
})

test('reload keeps draft credit and only newly reached chunks count in the next session', () => {
  let state = input(input(initial(item.id), item, 'G'), item, 'o')
  state = { ...state, draft: { ...state.draft, typed: 'G' } }
  state = parseBackup(JSON.stringify(state), [item])
  state = input(state, item, 'o', true)
  assert.equal(state.practice.latest?.chunks, 0)
  assert.equal(state.practice.totals.chunks, 1)
  for (const char of ' now.') state = input(state, item, char)
  assert.equal(state.practice.latest?.chunks, 1)
  assert.equal(state.practice.totals.chunks, 2)
})

test('legacy backups keep old practice and establish the current chunk baseline', () => {
  const state = input(input(initial(item.id), item, 'G'), item, 'o')
  const { practice, draft: { reachedChunks, ...draft }, ...rest } = state
  assert.equal(practice.totals.chunks, 1)
  assert.equal(reachedChunks, 1)
  const restored = parseBackup(JSON.stringify({ ...rest, draft }), [item])
  assert.deepEqual(restored, { ...state, practice: initial(item.id).practice })
})

test('backups reject malformed statistics, mismatched totals, and invalid chunk markers', () => {
  const state = input(input(initial(item.id), item, 'G'), item, 'o')
  const { practice, draft: { reachedChunks, ...draft }, ...rest } = state
  const totals = practice.totals
  for (const value of [
    { ...rest, draft: state.draft },
    { ...rest, practice, draft },
    { ...state, draft: { ...draft, reachedChunks: reachedChunks - 1 } },
    { ...state, draft: { ...draft, reachedChunks: reachedChunks + 1 } },
    { ...state, practice: { ...practice, totals: { ...totals, focusMs: 0.5 } } },
    { ...state, practice: { ...practice, totals: { ...totals, errors: 3 } } },
    { ...state, practice: { ...practice, totals: { ...totals, errors: 1 } } },
    { ...state, practice: { latest: null, totals } },
  ]) {
    assert.throws(() => parseBackup(JSON.stringify(value), [item]))
  }
})
