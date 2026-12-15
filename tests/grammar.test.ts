import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { searchGrammar } from '../src/grammar.ts'
import grammar from '../src/data/grammar.json' with { type: 'json' }
import curriculum from '../src/data/curriculum.json' with { type: 'json' }

function titles(query: string) {
  return searchGrammar(grammar.lessons, query).map((lesson) => lesson.titleZh)
}

test('result patterns lead to one concept, distinct from purpose', () => {
  for (const term of ['结果状语从句', 'so...that', ' such … that ', 'SO ... THAT', 'so many…that']) {
    assert.deepEqual(titles(term), ['结果状语从句'])
  }
  assert.deepEqual(titles('so that'), ['目的状语从句'])
})

test('search prefers exact titles and keeps dictionary abbreviations distinct', () => {
  assert.equal(titles('限定词')[0], '限定词')
  assert.equal(titles('conditional inversion')[0], '条件句倒装')
  assert.deepEqual(titles('v.'), ['动词'])
  assert.deepEqual(titles('n.'), ['名词'])
  assert.deepEqual(titles('adv.'), ['副词'])
  assert.deepEqual(titles('det.'), ['限定词'])
  assert.deepEqual(titles('不存在的概念'), [])
  assert.equal(titles('  ').length, grammar.lessons.length)
})

test('every clause and modifier practice module has a concept in its category', () => {
  for (const path of curriculum.modules) {
    if (!path.startsWith('grammar/') || path.startsWith('grammar/basics/')) continue
    const url = new URL('../src/data/curriculum/' + path, import.meta.url)
    const { title, categoryId } = JSON.parse(readFileSync(url, 'utf8'))
    const group = categoryId === 'modifiers' ? 'modifiers' : 'clauses'
    assert.ok(grammar.lessons.some((lesson) =>
      lesson.categoryId === group && lesson.titleZh === title,
    ), title)
  }
})

test('the guide covers the basic grammar and special sentence patterns', () => {
  const topics = ['名词', '动词', '形容词', '副词', '限定词', '冠词', '助动词', '小品词', '介词',
    '可数名词', '及物动词', '同义词', '反义词', '正式', '比喻', '否定倒装', '限制性短语倒装',
    '条件句倒装', '强调句', '助动词强调']
  for (const topic of topics) {
    assert.ok(grammar.lessons.some((lesson) => lesson.titleZh.includes(topic)), topic)
  }
})
