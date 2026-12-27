import assert from 'node:assert/strict'
import test from 'node:test'
import curriculum from '../src/data/curriculum.json' with { type: 'json' }
import star from '../src/data/curriculum/music/twinkle-twinkle-little-star.json' with { type: 'json' }
import { blanks, initial, input, parseBackup, songItems } from '../src/model.ts'
import { createRound } from '../src/learning.ts'

const song = {
  id: 'song-example',
  title: 'A New Day',
  lyrics: 'A new day begins | 新的一天开始了。\r\n\r\nIt’s bright,  it’s clear!\nA new day begins',
}

test('Music lists the full song directly and keeps each refrain separate', () => {
  assert.deepEqual(curriculum.categories.find(category => category.id === star.categoryId),
    { id: 'music', title: '音乐' })
  assert.ok(curriculum.modules.includes('music/' + star.id + '.json'))
  assert.equal(star.items.length, 30)
  const refrain = star.items.slice(0, 2).map(item => item.text)
  for (let end = 6; end <= star.items.length; end += 6) {
    assert.deepEqual(star.items.slice(end - 2, end).map(item => item.text), refrain)
  }
  assert.equal(new Set(star.items.map(item => item.id)).size, star.items.length)
})

test('removing a song keeps other progress and resumes the remaining review', () => {
  const [first, second] = star.items
  const retired = { ...first, id: 'take-me-to-your-heart-chorus-01' }
  let state = initial(retired.id)
  state.settings.mode = 'recall'
  state.review = [retired.id, second.id]
  state.completed[first.id] = { attempts: 30, errors: 1 }
  for (const char of retired.text) state = input(state, retired, char)

  const restored = parseBackup(JSON.stringify(state), star.items)
  assert.deepEqual(restored.completed, { [first.id]: state.completed[first.id] })
  assert.deepEqual(restored.learning.memory, {})
  assert.deepEqual(restored.learning.history, [])
  assert.deepEqual(restored.review, [second.id])
  assert.equal(restored.draft.id, second.id)
  assert.deepEqual(restored.practice, state.practice)
})

test('a saved smart round with a retired song returns to guided practice', () => {
  const id = 'take-me-to-your-heart-chorus-02'
  const state = initial(id)
  state.settings.mode = 'smart'
  state.learning.round = createRound(state, [id], id)
  const restored = parseBackup(JSON.stringify(state), star.items)
  assert.equal(restored.settings.mode, 'guided')
  assert.equal(restored.learning.round, undefined)
  assert.equal(restored.draft.id, star.items[0].id)
})

test('lyrics keep repeated lines in order and create separate exercises', () => {
  const items = songItems(song)
  assert.deepEqual(items.map((item) => item.text), [
    'A new day begins',
    "It's bright, it's clear!",
    'A new day begins',
  ])
  assert.equal(items[0].meaning, '新的一天开始了。')
  assert.equal(items[1].meaning, '第 2 行')
  assert.notEqual(items[0].id, items[2].id)
  assert.deepEqual(items[1].chunks.map((chunk) => chunk.phrase), ["It's bright,", "it's clear!"])
  for (const item of items) {
    assert.equal(item.chunks.map((chunk) => chunk.phrase).join(' '), item.text)
    assert.ok(blanks(item).length)
  }
})

test('lyrics reject empty input and identify lines that cannot be typed', () => {
  assert.throws(() => songItems({ ...song, lyrics: '  \n' }))
  for (const line of ['...', '一句中文', '| 中文']) {
    assert.throws(() => songItems({ ...song, lyrics: 'Hello\n\n' + line }), /第 3 行/)
  }
})

test('backup restores song progress without marking a repeated line complete', () => {
  const [first, , repeat] = songItems(song)
  let state = initial(first.id)
  state.songs = [song]
  for (const char of first.text) state = input(state, first, char)
  const restored = parseBackup(JSON.stringify(state), [])
  assert.deepEqual(restored, state)
  assert.ok(restored.completed[first.id])
  assert.equal(restored.completed[repeat.id], undefined)
  for (const songs of [undefined, null, {}, [null], [song, song], [{ ...song, lyrics: 1 }]]) {
    assert.throws(() => parseBackup(JSON.stringify({ ...state, songs }), []))
  }
})
