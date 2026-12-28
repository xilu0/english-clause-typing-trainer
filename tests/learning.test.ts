import assert from 'node:assert/strict'
import test from 'node:test'
import { blanks, freshDraft, initial, input, parseBackup, type Item, type State } from '../src/model.ts'
import { createRound, createTransferLookup, currentLevel, dueIds, engagement, learningStats } from '../src/learning.ts'

const item: Item = {
  id: 'a',
  text: 'Call me when you arrive.',
  meaning: '到了给我打电话。',
  chunks: [{ phrase: 'Call me', note: '' }, { phrase: 'when you arrive.', note: '' }],
  recallBlanks: ['when'],
  contextTag: 'Time',
}
const items = 'abcdefghij'.split('').map(id => ({ ...item, id }))
const ids = items.map(i => i.id)
const day = (n: number) => new Date(2026, 11, 20 + n).getTime()
const restore = (state: unknown) => parseBackup(JSON.stringify(state), items)
function finish(state: State, n = 0, text = item.text) {
  for (const c of text) state = input(state, item, c, false, day(n) + 100)
  return state
}
function recall(state = initial(item.id)): State {
  return { ...state, settings: { ...state.settings, mode: 'recall' }, draft: freshDraft(item.id) }
}

test('a standard round mixes five guided sentences with five delayed recalls', () => {
  const s = initial('a')
  const r = createRound(s, ids, 'a')
  assert.deepEqual(r.steps.map(step => step.id + step.level),
    ['a1', 'b1', 'c1', 'a2', 'd1', 'b2', 'e1', 'c2', 'd2', 'e2'])
  assert.equal(r.nextId, 'f')
  for (const size of [5, 10, 20] as const) {
    s.settings.roundSize = size
    assert.equal(createRound(s, ['a'], 'a').steps.length, size)
  }
})

test('guided practice schedules tomorrow and never counts as independent recall', () => {
  const s = finish(initial('a'))
  assert.equal(s.learning.history.length, 0)
  assert.equal(s.learning.memory.a.successfulRecalls, 0)
  assert.deepEqual(dueIds(s.learning.memory, day(1) - 1), [])
  assert.deepEqual(dueIds(s.learning.memory, day(1)), ['a'])
  assert.deepEqual(createRound(s, ids, 'b', undefined, day(1)).steps[0], { id: 'a', level: 2 })
  assert.deepEqual(createRound(s, ids, 'b', ['a']).steps, [{ id: 'a', level: 2 }])
})

test('early practice cannot advance the 1, 3, 7 and 14 day schedule', () => {
  let s = finish(recall())
  for (const [now, next] of [[0, 1], [1, 4], [2, 4], [4, 11], [11, 25]]) {
    s = finish(recall(s), now)
    assert.equal(s.learning.memory.a.nextReviewAt, day(next))
  }
  const stats = Object.fromEntries(learningStats(s))
  assert.equal(stats['次日独立回忆率'], '100%')
  assert.equal(stats['7 天回忆率'], '100%')
  assert.equal(stats['每分钟独立回忆'], '—')
  assert.equal(engagement(s.learning, day(11))[0][1], '1 天')
  assert.deepEqual(restore(s), s)
})

test('two successes increase the level and two assisted recalls reduce it', () => {
  let s = finish(recall(finish(recall())), 1)
  assert.equal(s.learning.memory.a.level, 3)
  for (const n of [4, 5]) {
    s = recall(s)
    s.settings.recallLevel = 3
    s.draft.revealed = [13]
    s = finish(restore(s), n)
    assert.equal(s.learning.memory.a.nextReviewAt, day(n + 1))
  }
  assert.equal(s.learning.memory.a.level, 2)
  assert.equal(s.learning.memory.a.hintsUsed, 2)
  assert.equal(s.learning.memory.a.failedRecalls, 2)
  assert.equal(Object.fromEntries(learningStats(s))['提示使用率'], '50%')
})

test('hidden words, chunks and full sentences have distinct masks', () => {
  assert.deepEqual(([1, 2, 3, 4] as const).map(n => blanks(item, n).map(m => m[0])), [
    [], ['when'], ['when', 'you', 'arrive'], ['Call', 'me', 'when', 'you', 'arrive'],
  ])
})

test('visible typos only affect typing while audio and hidden mistakes affect recall', () => {
  const visible = finish(recall(), 0, item.text.replace('Call', 'Fall'))
  assert.equal(visible.draft.errors, 1)
  assert.equal(visible.learning.memory.a.successfulRecalls, 1)
  const audio = recall()
  audio.draft.audio = true
  assert.equal(finish(audio).learning.memory.a.successfulRecalls, 0)
  for (const strict of [true, false]) {
    const s = recall()
    s.settings.strict = strict
    const wrong = finish(s, 0, 'Call me x')
    wrong.draft.typed = 'Call me '
    const corrected = finish(restore(wrong), 0, 'when you arrive.')
    assert.equal(corrected.draft.errors, 1)
    assert.equal(corrected.learning.memory.a.failedRecalls, 1)
    assert.equal(input(corrected, item, 'z'), corrected)
  }
})

test('a repeated sentence restores the right step and counts the round once', () => {
  let s = initial('a')
  s.settings.mode = 'smart'
  s.learning.round = createRound(s, ['a'], 'a')
  for (let i = 0; i < 10; i++) {
    s.learning.round!.index = i
    s.draft = freshDraft('a')
    s = restore(input(s, item, 'C', false, day(0)))
    assert.equal(currentLevel(s), i % 2 ? 2 : 1)
    s = finish(s, 0, item.text.slice(1))
  }
  assert.equal(s.learning.started, 1)
  assert.equal(s.learning.finished, 1)
  assert.equal(s.learning.round!.correct, 5)
  assert.deepEqual(restore(s), s)
})

test('legacy backups start with no memory data and invalid round data fails', () => {
  const s = initial('a')
  const legacy = JSON.parse(JSON.stringify(s))
  delete legacy.learning
  for (const k of ['focusView', 'roundSize', 'recallLevel', 'breakMinutes']) delete legacy.settings[k]
  assert.deepEqual(restore(legacy), s)
  s.settings.mode = 'smart'
  assert.throws(() => restore(s))
  const round = createRound(s, ids, 'a')
  for (const patch of [{ index: 33 }, { index: 1 }, { steps: [] }, { correct: 1 }, { retry: ['missing'] }]) {
    s.learning.round = { ...round, ...patch }
    assert.throws(() => restore(s))
  }
  const completed = finish(recall())
  completed.learning.memory.a.stage = 9
  assert.throws(() => restore(completed))
})

test('transfer practice only uses explicit sentence pairs', () => {
  const transferTarget = createTransferLookup(items)
  assert.equal(transferTarget('paired-scenes-01'), 'paired-scenes-02')
  assert.equal(transferTarget('paired-scenes-08'), 'paired-scenes-07')
  assert.equal(transferTarget('a'), undefined)
})

test('adjacent exercises with different lessons or the same scene are not paired', () => {
  const lookup = createTransferLookup([
    { ...item, id: 'one', grammarLessonId: 'time', scene: 'tech' },
    { ...item, id: 'two', grammarLessonId: 'time', scene: 'tech' },
    { ...item, id: 'three', grammarLessonId: 'reason', scene: 'daily' },
  ])
  for (const id of ['one', 'two', 'three']) assert.equal(lookup(id), undefined)
})

test('a one-word target chunk still gains another phrase at level three', () => {
  const short = {
    ...item, text: 'Check the logs.', recallBlanks: ['Check'],
    chunks: [{ phrase: 'Check', note: '' }, { phrase: 'the logs.', note: '' }],
  }
  assert.deepEqual(blanks(short, 3).map(m => m[0]), ['Check', 'the', 'logs'])
})
