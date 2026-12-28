import fs from 'node:fs'
import Ajv from 'ajv'
const read = (name) =>
  JSON.parse(
    fs.readFileSync(new URL('../src/data/' + name, import.meta.url), 'utf8'),
  )
const { modules: modulePaths, ...metadata } = read('curriculum.json')
const modulePathPattern = /^(?:[a-z0-9-]+\/)+[a-z0-9-]+\.json$/
if (!Array.isArray(modulePaths) || modulePaths.some((path) => (
  typeof path !== 'string' || !modulePathPattern.test(path)
))) {
  throw Error('Expected a list of module paths in curriculum.json')
}
const data = {
  ...metadata,
  modules: modulePaths.map((path) => read('curriculum/' + path)),
}
const ajv = new Ajv({ allErrors: true })
function checkSchema(data, name) {
  const validate = ajv.compile(read(name))
  if (!validate(data)) throw Error(name + ': ' + JSON.stringify(validate.errors, null, 2))
}
checkSchema(data, 'curriculum.schema.json')
const categoryFolders = new Map()
function checkCategories(categories, parent = '') {
  for (const { id, children = [] } of categories) {
    if (categoryFolders.has(id)) throw Error('Duplicate category ID: ' + id)
    const folder = parent + id + '/'
    categoryFolders.set(id, folder)
    checkCategories(children, folder)
  }
}
checkCategories(data.categories)

const sentenceKey = text => text.toLowerCase().replace(/[^a-z0-9']+/g, ' ').trim()
const sentenceCounts = new Map()
const phraseKeys = new Set()
const ids = new Set()
function checkId(id) {
  if (ids.has(id)) throw Error('Duplicate ID: ' + id)
  ids.add(id)
}
for (const [index, module] of data.modules.entries()) {
  checkId(module.id)
  const folder = categoryFolders.get(module.categoryId)
  if (!folder)
    throw Error('Unknown category ID for ' + module.id + ': ' + module.categoryId)
  const expectedPath = folder + module.id + '.json'
  if (modulePaths[index] !== expectedPath)
    throw Error('Expected module file at ' + expectedPath + ', found ' + modulePaths[index])
  for (const item of module.items) {
    checkId(item.id)
    const key = sentenceKey(item.text)
    sentenceCounts.set(key, (sentenceCounts.get(key) ?? 0) + 1)
    if (item.chunks.map((c) => c.phrase).join(' ') !== item.text)
      throw Error('Chunk mismatch: ' + item.id)
    const words = item.text.toLowerCase().match(/[a-z]+(?:'[a-z]+)*/g) ?? []
    if (item.recallBlanks.some((w) => !words.includes(w.toLowerCase())))
      throw Error('Unknown recall word: ' + item.id)
    if (module.categoryId === 'phrases' && !item.recallPhrase)
      throw Error('Missing recall phrase: ' + item.id)
    if (item.recallPhrase) {
      const phrase = item.recallPhrase
      const chunk = item.chunks.find(c => c.phrase.replace(/[.,!?]+$/, '') === phrase)
      const text = item.text.toLowerCase()
      const key = phrase.toLowerCase()
      if (!chunk?.note.trim() || item.recallBlanks.join(' ') !== phrase ||
          text.indexOf(key) !== text.lastIndexOf(key))
        throw Error('Expected one annotated phrase matching the recall words: ' + item.id)
      if (phraseKeys.has(key)) throw Error('Duplicate phrase: ' + phrase)
      phraseKeys.add(key)
    }
  }
}
const grammar = read('grammar.json')
checkSchema(grammar, 'grammar.schema.json')
validateGrammarReviews(data.modules, grammar.lessons)
const practiceModules = new Map(data.modules
  .filter(module => categoryFolders.get(module.categoryId).startsWith('grammar/') && module.categoryId !== 'basics')
  .map(module => [module.id, module]))
const linkedModules = new Set()
const categoryIds = new Set()
for (const category of grammar.categories) {
  if (categoryIds.has(category.id)) throw Error('Duplicate grammar category: ' + category.id)
  categoryIds.add(category.id)
}
for (const lesson of grammar.lessons) {
  checkId(lesson.id)
  if (!categoryIds.has(lesson.categoryId))
    throw Error('Unknown grammar category for ' + lesson.id)
  const module = practiceModules.get(lesson.practiceModuleId)
  if (!module) throw Error('Missing grammar practice module for ' + lesson.id)
  if (linkedModules.has(module.id)) throw Error('Duplicate grammar practice link: ' + module.id)
  linkedModules.add(module.id)
  if (!categoryFolders.get(module.categoryId).startsWith('grammar/' + lesson.categoryId + '/'))
    throw Error('Grammar category mismatch for ' + lesson.id)
  if (module.title !== lesson.titleZh) throw Error('Grammar title mismatch for ' + lesson.id)
  if (module.items.length < 10) throw Error('Expected at least 10 exercises in ' + module.id)
  for (const pattern of lesson.patterns) {
    for (const example of pattern.examples) {
      if (!example.sentence.includes(example.emphasis))
        throw Error('Invalid example emphasis: ' + lesson.id)
    }
  }
  if (lesson.check.answer >= lesson.check.options.length)
    throw Error('Invalid grammar answer: ' + lesson.id)
}
for (const id of practiceModules.keys()) {
  if (!linkedModules.has(id)) throw Error('Missing grammar concept for ' + id)
}
for (const id of categoryIds) {
  if (!grammar.lessons.some((lesson) => lesson.categoryId === id))
    throw Error('Empty grammar category: ' + id)
}
console.log(
  'Validated ' +
    data.modules.length +
    ' modules and ' +
    data.modules.flatMap((m) => m.items).length +
    ' exercises, ' +
    grammar.lessons.length +
    ' grammar lessons, and ' + phraseKeys.size + ' phrases.',
)

function validateGrammarReviews(modules, lessons) {
  const supplements = new Set(['grammar-concepts', 'sentence-patterns-c1'])
  const reviewLessons = new Map(lessons.map(lesson => [lesson.id, lesson.titleZh]))
  for (const module of modules) {
    const graded = module.categoryId === 'basics' && !supplements.has(module.id)
    if (!graded) {
      if (module.items.some(item => item.grammarLessonId))
        throw Error('Unexpected grammar review metadata in ' + module.id)
      continue
    }
    for (let i = 0; i < module.items.length; i += 2) {
      const tech = module.items[i]
      const daily = module.items[i + 1]
      const title = reviewLessons.get(tech.grammarLessonId)
      if (!title) throw Error('Missing, unknown or repeated grammar review concept: ' + tech.id)
      if (tech.scene !== 'tech' || daily?.scene !== 'daily' || daily.grammarLessonId !== tech.grammarLessonId)
        throw Error('Expected a technical and daily pair at ' + tech.id)
      for (const item of [tech, daily]) {
        const scene = item.scene === 'tech' ? '软件开发' : '日常生活'
        if (item.contextTag !== scene + ' · ' + title) throw Error('Invalid review label: ' + item.id)
        if (sentenceCounts.get(sentenceKey(item.text)) !== 1) throw Error('Duplicate review sentence: ' + item.id)
        if (!/[\u4e00-\u9fff]/.test(item.meaning) || !item.chunks.some(chunk => /[\u4e00-\u9fff]/.test(chunk.note)))
          throw Error('Missing Chinese translation or grammar note: ' + item.id)
      }
      reviewLessons.delete(tech.grammarLessonId)
    }
  }
  if (reviewLessons.size) throw Error('Missing grammar review pairs: ' + [...reviewLessons.keys()].join(', '))
}
