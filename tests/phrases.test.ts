import assert from 'node:assert/strict'
import test from 'node:test'
import curriculum from '../src/data/curriculum.json' with { type: 'json' }
import phrases from '../src/data/curriculum/phrases/common-phrases.json' with { type: 'json' }
import { createRound, dueIds } from '../src/learning.ts'
import { blanks, initial, input, parseBackup, type Item } from '../src/model.ts'
import { results, validateRow } from '../src/services/progress.ts'

const items = phrases.items as Item[]
const ids = items.map(item => item.id)

test('the module picker lists all 30 phrases in one module', () => {
  assert.deepEqual(curriculum.modules.filter(path => path.startsWith('phrases/')), [
    'phrases/common-phrases.json',
  ])
  assert.equal(curriculum.categories.find(c => c.id === phrases.categoryId)?.title, '短语')
  assert.equal(phrases.title, '常用短语')
  assert.equal(items.length, 30)
  assert.equal(items.filter(item => item.scene === 'daily').length, 15)
  assert.equal(items.filter(item => item.scene === 'tech').length, 15)
})

test('keyword recall hides just the annotated phrase in each translated example', () => {
  for (const item of items) {
    assert.match(item.meaning, /[\u4e00-\u9fff]/)
    const target = item.recallPhrase
    assert.ok(target)
    const chunk = item.chunks.find(c => c.phrase.replace(/[.,!?]+$/, '') === target)
    assert.ok(chunk?.note.includes(target))
    assert.deepEqual(blanks(item, 1), [])
    const hidden = blanks(item, 2)
    assert.equal(hidden.map(m => m[0]).join(' '), target)
    assert.equal(hidden[0].index, item.text.indexOf(target))
    assert.ok(blanks(item, 3).length > hidden.length)
    assert.ok(blanks(item, 4).length > hidden.length)
  }
})

test('get used to leaves the earlier to visible and counts only hidden errors for recall', () => {
  const item = items.find(i => i.recallPhrase === 'get used to')!
  const start = item.text.indexOf('get used to')
  assert.deepEqual(blanks(item).map(m => m.index), [start, start + 4, start + 9])
  let state = initial(item.id)
  state.settings.mode = 'recall'
  for (const char of 'It took me a while xo ') state = input(state, item, char)
  assert.equal(state.draft.errors, 1)
  assert.ok(!state.draft.wrongRecall)
  assert.ok(input(state, item, 'x').draft.wrongRecall)
})

test('phrase completions use shared review, statistics, backups and cloud results', () => {
  const first = items[0]
  let state = initial(first.id)
  state.settings.mode = 'recall'
  for (const char of first.text) state = input(state, first, char)
  assert.ok(state.draft.done)
  assert.equal(state.completed[first.id].attempts, first.text.length)
  assert.equal(state.practice.totals.attempts, first.text.length)
  assert.equal(state.learning.memory[first.id].successfulRecalls, 1)
  const due = state.learning.memory[first.id].nextReviewAt
  assert.deepEqual(dueIds(state.learning.memory, due), [first.id])
  assert.equal(createRound(state, ids, ids[1], undefined, due).steps[0].id, first.id)
  assert.deepEqual(parseBackup(JSON.stringify(state), items), state)
  const payload = results(state, new Set(ids))
  const saved = validateRow({ schema_version: 1, revision: '1', payload }, items)
  assert.deepEqual(saved.completed, state.completed)
  assert.deepEqual(saved.learning.memory, state.learning.memory)
})
