import assert from 'node:assert/strict'
import test from 'node:test'
import phrases from '../src/data/phrases.json' with { type: 'json' }
import {
  phraseDisplay, phraseReducer, phraseTarget, restorePhrases, selectPhrases, type PhraseState,
} from '../src/phrases.ts'

const first = phrases[0]
const guided = restorePhrases(null)
const recall = phraseReducer(guided, { type: 'mode', mode: 'recall' })

function typeText(state: PhraseState, text: string, strict = false) {
  for (const char of text) state = phraseReducer(state, { type: 'type', char, strict })
  return state
}

test('work and DevOps share one filter and daily practice has its own examples', () => {
  const work = selectPhrases('work', {})
  const daily = selectPhrases('daily', {})
  assert.ok(work.length >= 15 && daily.length >= 15)
  assert.deepEqual(new Set(work.map(p => p.category)), new Set(['work', 'devops']))
  assert.ok(daily.every(p => p.category === 'daily'))
  assert.equal(work.length + daily.length, phrases.length)
  assert.equal(selectPhrases('review', {}).length, 0)
})

test('guided typing requires the whole example, including the last character', () => {
  const partial = typeText(guided, first.example.slice(0, -1))
  assert.equal(phraseReducer(partial, { type: 'next' }), partial)
  const done = typeText(partial, first.example.slice(-1))
  assert.equal(done.results[first.phrase].status, 'mastered')
  assert.equal(phraseReducer(done, { type: 'next' }).current, phrases[1].phrase)
})

test('recall masks every word, toggles initials, and only requires the phrase', () => {
  for (const item of phrases) {
    const state = { ...recall, current: item.phrase }
    const target = phraseTarget(item, state.mode)
    assert.equal(phraseDisplay(state, target), item.phrase.replace(/[^ ]/g, '_'))
    const hinted = phraseReducer(state, { type: 'hint', hint: 'initials' })
    assert.equal(phraseDisplay(hinted, target), item.phrase.replace(/\B[a-z]/gi, '_'))
    assert.deepEqual(phraseReducer(hinted, { type: 'hint', hint: 'initials' }), state)
    const done = typeText(hinted, item.phrase)
    assert.equal(done.results[item.phrase].status, 'mastered')
  }
})

test('a wrong answer of the correct length blocks Enter and keeps errors after correction', () => {
  const wrong = typeText(recall, first.phrase.slice(0, -1) + '!')
  assert.equal(phraseReducer(wrong, { type: 'next' }), wrong)
  assert.deepEqual(wrong.results[first.phrase], { status: 'review', errors: 1 })
  const corrected = phraseReducer(wrong, { type: 'backspace' })
  const done = typeText(restorePhrases(JSON.stringify(corrected)), first.phrase.slice(-1))
  assert.deepEqual(done.results[first.phrase], { status: 'review', errors: 1 })
  assert.equal(phraseReducer(done, { type: 'next' }).current, phrases[1].phrase)
})

test('strict mode rejects wrong characters and a fresh attempt preserves the error count', () => {
  const wrong = typeText(guided, '!!', true)
  assert.equal(wrong.typed, '')
  assert.equal(wrong.rejected, true)
  const reset = phraseReducer(wrong, { type: 'reset' })
  assert.deepEqual(reset.results[first.phrase], { status: 'review', errors: 2 })
  const done = typeText(reset, first.example)
  assert.deepEqual(done.results[first.phrase], { status: 'mastered', errors: 2 })
})

test('revealing and hiding the full answer adds a review without a spelling error', () => {
  const revealed = phraseReducer(recall, { type: 'hint', hint: 'answer' })
  assert.equal(phraseDisplay(revealed, first.phrase), first.phrase)
  assert.deepEqual(selectPhrases('review', revealed.results), [first])
  const hidden = phraseReducer(revealed, { type: 'hint', hint: 'none' })
  const done = typeText(restorePhrases(JSON.stringify(hidden)), first.phrase)
  assert.deepEqual(done.results[first.phrase], { status: 'review', errors: 0 })
})

test('clean reviews stay visible until Enter and never skip the next review', () => {
  const results = Object.fromEntries(phrases.slice(0, 2).map(item =>
    [item.phrase, { status: 'review', errors: 1 }]))
  let state = restorePhrases(JSON.stringify({ ...recall, results, scene: 'review' }))
  for (const item of phrases.slice(0, 2)) {
    assert.equal(state.current, item.phrase)
    const done = typeText(state, item.phrase)
    const restored = restorePhrases(JSON.stringify(done))
    assert.deepEqual(restored, done)
    state = phraseReducer(restored, { type: 'next' })
  }
  assert.equal(state.current, '')
  assert.equal(selectPhrases('review', state.results).length, 0)
})

test('invalid saves and removed phrases do not break practice', () => {
  assert.deepEqual(restorePhrases('{'), guided)
  assert.deepEqual(restorePhrases(JSON.stringify({
    current: 'deleted', mode: 'unknown', scene: 'unknown',
    results: { deleted: { status: 'review', errors: 2 }, [first.phrase]: { status: 'review', errors: -1 } },
  })), guided)
})
