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
  type Item,
} from '../src/model.ts'
const item: Item = {
  id: 'sample',
  text: 'Go now.',
  meaning: '现在去。',
  contextTag: 'Daily Life',
  chunks: [],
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
