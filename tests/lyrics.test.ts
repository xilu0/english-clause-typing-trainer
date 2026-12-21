import assert from 'node:assert/strict'
import test from 'node:test'
import { blanks, initial, input, parseBackup, songItems } from '../src/model.ts'

const song = {
  id: 'song-example',
  title: 'A New Day',
  lyrics: 'A new day begins | 新的一天开始了。\r\n\r\nIt’s bright,  it’s clear!\nA new day begins',
}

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
