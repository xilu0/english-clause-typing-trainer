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

test('the module picker follows the concept directory and keeps mixed review last', () => {
  const groups = curriculum.categories.find(category => category.id === 'grammar')!.children!
  assert.deepEqual(groups.map(({ id, title }) => ({ id, title })), [
    ...grammar.categories.map(({ id, titleZh }) => ({ id, title: titleZh })),
    { id: 'basics', title: '综合练习' },
  ])
  const clauses = groups.find(group => group.id === 'clauses')!
  assert.deepEqual(clauses.children?.map(group => group.id), ['nominal', 'relative', 'adverbial'])
})

test('each grammar concept has its own practice module and mixed review stays separate', () => {
  const lessons = new Map(grammar.lessons.map(lesson => [lesson.practiceModuleId, lesson]))
  assert.equal(lessons.size, grammar.lessons.length)
  assert.ok(lessons.size >= 67)
  let reviewCount = 0
  for (const path of curriculum.modules) {
    const [root, category] = path.split('/')
    if (root !== 'grammar') continue
    const url = new URL('../src/data/curriculum/' + path, import.meta.url)
    const { id, title, items } = JSON.parse(readFileSync(url, 'utf8'))
    if (category === 'basics') {
      assert.ok(!lessons.has(id))
      reviewCount += items.length
      continue
    }
    const lesson = lessons.get(id)
    assert.equal(lesson?.categoryId, category, title)
    assert.equal(lesson?.titleZh, title)
    assert.ok(items.length >= 10, title)
    lessons.delete(id)
  }
  assert.equal(lessons.size, 0)
  assert.equal(reviewCount, 34)
})

test('new grammar topics can be found by Chinese name or English term', () => {
  assert.equal(titles('SVO')[0], '主谓宾')
  assert.equal(titles('present perfect')[0], '现在完成时')
  assert.equal(titles('被动语态')[0], '主动语态与被动语态')
  assert.equal(titles('不定式')[0], '不定式')
})

test('the guide covers the basic grammar and special sentence patterns', () => {
  const topics = ['名词', '动词', '形容词', '副词', '限定词', '冠词', '助动词', '小品词', '介词',
    '可数名词', '及物动词', '同义词', '反义词', '正式', '比喻', '否定倒装', '限制性短语倒装',
    '条件句倒装', '强调句', '助动词强调']
  for (const topic of topics) {
    assert.ok(grammar.lessons.some((lesson) => lesson.titleZh.includes(topic)), topic)
  }
})
